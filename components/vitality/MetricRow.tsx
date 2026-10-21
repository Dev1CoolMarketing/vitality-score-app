import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Pointer } from 'lucide-react-native';
import { runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';

import type { MetricDescriptor } from '@/components/vitality/config';
import DescriptorCopyText from '@/components/vitality/DescriptorCopyText';
import { TRADEMARK_NAME } from '@/lib/branding';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  DISCRETE_SLIDER_TUNING,
  clampDiscreteSliderValue,
  getDiscreteSliderRawValueFromTrackPosition,
  getStableRoundedSliderValue,
} from '@/lib/discreteSlider';
import type { AppPalette } from '@/lib/theme/appTheme';
import type { EnergyScoreKey } from '@/lib/vitality';

type MetricRowProps = {
  accentColor: string;
  accentTint: string;
  descriptor: MetricDescriptor;
  expandGestureArea?: boolean;
  metricId: EnergyScoreKey;
  onChange: (value: number) => void;
  onLearnMore?: () => void;
  onOpenDescription: (
    metricId: EnergyScoreKey,
    restoreFocus?: (() => void) | null,
  ) => void;
  showDragHint?: boolean;
  showInfoButton?: boolean;
  value: number | null;
  viewportWidth?: number;
};

type VitalityMeterLayout = {
  meterMinHeight: number;
  meterPaddingHorizontal: number;
  meterPaddingTop: number;
  towerGap: number;
  towerHeightScale: number;
  towerPaddingBottom: number;
  towerRowMinHeight: number;
  towerValueFontSize: number;
  towerValueLineHeight: number;
  towerRadiusBottom: number;
  towerRadiusTop: number;
};

const MIN_VALUE = 0;
const MAX_VALUE = 10;
const VITALITY_BRAND_GREEN = '#447744';
const TOWER_VALUES = Array.from(
  { length: MAX_VALUE - MIN_VALUE + 1 },
  (_, index) => MIN_VALUE + index,
);

export const VITALITY_METER_COMPACT_MAX_WIDTH = 560;

const DEFAULT_VITALITY_METER_GESTURE_TUNING = Object.freeze({
  horizontalActivationOffsetPx: 6,
  tapMaxDistancePx: 8,
  verticalFailOffsetPx: 12,
});

const ANDROID_VITALITY_METER_GESTURE_TUNING = Object.freeze({
  // Android's parent ScrollView tends to win diagonal gestures sooner than
  // iOS. Activate horizontal intent quickly and allow normal finger wobble.
  horizontalActivationOffsetPx: 2,
  tapMaxDistancePx: 14,
  verticalFailOffsetPx: 24,
});

export const getVitalityMeterGestureTuning = (platform: string) =>
  platform === 'android'
    ? ANDROID_VITALITY_METER_GESTURE_TUNING
    : DEFAULT_VITALITY_METER_GESTURE_TUNING;

export const VITALITY_METER_GESTURE_TUNING =
  getVitalityMeterGestureTuning(Platform.OS);

const REGULAR_LAYOUT: VitalityMeterLayout = Object.freeze({
  meterMinHeight: 150,
  meterPaddingHorizontal: 16,
  meterPaddingTop: 4,
  towerGap: 6,
  towerHeightScale: 1,
  towerPaddingBottom: 12,
  towerRowMinHeight: 136,
  towerValueFontSize: 14,
  towerValueLineHeight: 16,
  towerRadiusBottom: 10,
  towerRadiusTop: 18,
});

const COMPACT_LAYOUT: VitalityMeterLayout = Object.freeze({
  meterMinHeight: 120,
  meterPaddingHorizontal: 14,
  meterPaddingTop: 0,
  towerGap: 5,
  towerHeightScale: 0.76,
  towerPaddingBottom: 8,
  towerRowMinHeight: 112,
  towerValueFontSize: 11,
  towerValueLineHeight: 12,
  towerRadiusBottom: 8,
  towerRadiusTop: 14,
});

export const getVitalityMeterLayout = (
  viewportWidth: number,
): VitalityMeterLayout =>
  viewportWidth <= VITALITY_METER_COMPACT_MAX_WIDTH
    ? COMPACT_LAYOUT
    : REGULAR_LAYOUT;

export default function MetricRow({
  accentColor,
  descriptor,
  expandGestureArea = false,
  metricId,
  onChange,
  onLearnMore,
  onOpenDescription,
  showDragHint = false,
  showInfoButton = true,
  value,
  viewportWidth,
}: MetricRowProps) {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  // Measured width of the meter itself. The window width stops being a proxy
  // for it as soon as the meter sits inside a capped column (tablet/desktop),
  // so prefer what we actually measured and fall back until first layout.
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const resolvedWidth =
    measuredWidth > 0
      ? measuredWidth
      : (viewportWidth ?? (width > 0 ? width : 1024));
  const meterLayout = useMemo(
    () => getVitalityMeterLayout(resolvedWidth),
    [resolvedWidth],
  );
  const infoRef = useRef<any>(null);
  const committedValueRef = useRef<number | null>(value);
  // The parent passes a fresh onChange every render. Reading it through a ref keeps
  // the callbacks below, and so the Pan gesture, stable; rebuilding the gesture
  // mid-drag re-sends every worklet to the UI runtime on each step.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const [displayInteger, setDisplayInteger] = useState<number | null>(value);
  const [isDragging, setIsDragging] = useState(false);
  const trackWidth = useSharedValue(0);
  const roundedValue = useSharedValue(value ?? MIN_VALUE);
  const rawValue = useSharedValue(value ?? MIN_VALUE);
  const hasSelection = useSharedValue(value !== null);
  const dragHintTranslateX = useRef(new Animated.Value(0)).current;
  const dragHintOpacity = useRef(new Animated.Value(0)).current;
  const labelId = `metric-label-${metricId}`;

  useEffect(() => {
    committedValueRef.current = value;
    if (!isDragging) {
      setDisplayInteger(value);
      roundedValue.value = value ?? MIN_VALUE;
      rawValue.value = value ?? MIN_VALUE;
      hasSelection.value = value !== null;
    }
  }, [hasSelection, isDragging, rawValue, roundedValue, value]);

  useEffect(() => {
    dragHintTranslateX.stopAnimation();
    dragHintOpacity.stopAnimation();

    if (!showDragHint) {
      dragHintTranslateX.setValue(0);
      dragHintOpacity.setValue(0);
      return;
    }

    dragHintOpacity.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dragHintTranslateX, {
          toValue: 18,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(dragHintTranslateX, {
          toValue: -18,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(dragHintTranslateX, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => {
      loop.stop();
      dragHintTranslateX.setValue(0);
      dragHintOpacity.setValue(0);
    };
  }, [dragHintOpacity, dragHintTranslateX, showDragHint]);

  const roundedActiveValue = displayInteger ?? value ?? MIN_VALUE;
  const selectedValue =
    value === null && displayInteger === null ? null : roundedActiveValue;
  const visibleSelectedValue = selectedValue ?? MIN_VALUE;
  const scoreValueLabel = String(visibleSelectedValue);
  const sliderLabel =
    selectedValue === null ? 'No rating selected' : `${selectedValue} out of 10`;
  const selectedDescriptor =
    selectedValue === null
      ? null
      : selectedValue === MIN_VALUE
        ? descriptor.low.anchor
        : selectedValue === MAX_VALUE
          ? descriptor.high.anchor
          : descriptor.selectedDescriptors?.[selectedValue] ?? null;
  const dimTowerColor = palette.surfaceMuted;
  const dimTowerBorderColor = palette.border;

  const openDescriptionFrom = useCallback(
    (ref: RefObject<any>) => {
      onOpenDescription(metricId, () => ref.current?.focus?.());
    },
    [metricId, onOpenDescription],
  );

  const setDraggingState = useCallback((nextValue: boolean) => {
    setIsDragging((current) => (current === nextValue ? current : nextValue));
  }, []);

  const commitSelectedValue = useCallback(
    (nextValue: number) => {
      setDisplayInteger((current) => (current === nextValue ? current : nextValue));
      if (committedValueRef.current === nextValue) {
        return;
      }
      committedValueRef.current = nextValue;
      onChangeRef.current(nextValue);
    },
    [],
  );

  const updateSelectionFromTrackPosition = useCallback(
    (trackPosition: number, allowSnapThreshold: boolean) => {
      'worklet';

      // Keep the interactive track aligned with the inset tower row so larger
      // left/right gutters do not shift the 0 and 10 values inward.
      const trackInset = meterLayout.meterPaddingHorizontal;
      const effectiveTrackWidth = Math.max(trackWidth.value - trackInset * 2, 1);
      const alignedTrackPosition = Math.min(
        Math.max(trackPosition - trackInset, 0),
        effectiveTrackWidth,
      );

      const nextRawValue = getDiscreteSliderRawValueFromTrackPosition(
        alignedTrackPosition,
        effectiveTrackWidth,
        MIN_VALUE,
        MAX_VALUE,
      );
      const nextRoundedValue =
        hasSelection.value && allowSnapThreshold
          ? getStableRoundedSliderValue({
              rawValue: nextRawValue,
              lastRoundedValue: roundedValue.value,
              min: MIN_VALUE,
              max: MAX_VALUE,
              snapThreshold: DISCRETE_SLIDER_TUNING.snapThreshold,
            })
          : clampDiscreteSliderValue(
              Math.round(nextRawValue),
              MIN_VALUE,
              MAX_VALUE,
            );

      rawValue.value = nextRawValue;

      if (!hasSelection.value || roundedValue.value !== nextRoundedValue) {
        roundedValue.value = nextRoundedValue;
        hasSelection.value = true;
        runOnJS(commitSelectedValue)(nextRoundedValue);
      }
    },
    [
      commitSelectedValue,
      hasSelection,
      meterLayout.meterPaddingHorizontal,
      rawValue,
      roundedValue,
      trackWidth,
    ],
  );

  const sliderGesture = useMemo(() => {
    // The 'worklet' directives below are deliberate. The Reanimated babel plugin only
    // auto-workletizes gesture callbacks it can trace through an unbroken `Gesture.Pan()`
    // chain; the directives make that independent of chain shape, so a later edit that
    // splits the chain cannot silently push these onto the JS thread. On Android that
    // regression is invisible until a real device fails to drag. Keep them.
    //
    // Directional arbitration is used on every platform: VITALITY_METER_GESTURE_TUNING
    // already resolves to Android-specific values (tighter horizontal activation, wider
    // vertical tolerance), so the platform difference lives in the tuning table rather
    // than in two divergent gesture configs. activeOffsetX claims horizontal intent
    // before the parent ScrollView's touch slop; failOffsetY yields vertical to it.
    const panGesture = Gesture.Pan()
      .activeOffsetX([
        -VITALITY_METER_GESTURE_TUNING.horizontalActivationOffsetPx,
        VITALITY_METER_GESTURE_TUNING.horizontalActivationOffsetPx,
      ])
      .failOffsetY([
        -VITALITY_METER_GESTURE_TUNING.verticalFailOffsetPx,
        VITALITY_METER_GESTURE_TUNING.verticalFailOffsetPx,
      ])
      .shouldCancelWhenOutside(false)
      .onStart((event) => {
        'worklet';
        runOnJS(setDraggingState)(true);
        updateSelectionFromTrackPosition(event.x, false);
      })
      .onUpdate((event) => {
        'worklet';
        updateSelectionFromTrackPosition(event.x, true);
      })
      .onFinalize(() => {
        'worklet';
        rawValue.value = withTiming(roundedValue.value, {
          duration: DISCRETE_SLIDER_TUNING.releaseSettleDurationMs,
        });
        runOnJS(setDraggingState)(false);
      });

    const tapGesture = Gesture.Tap()
      .maxDistance(VITALITY_METER_GESTURE_TUNING.tapMaxDistancePx)
      .onEnd((event, success) => {
        'worklet';
        if (!success) {
          return;
        }
        updateSelectionFromTrackPosition(event.x, false);
      });

    return Gesture.Exclusive(panGesture, tapGesture);
  }, [rawValue, roundedValue, setDraggingState, updateSelectionFromTrackPosition]);

  const selectValue = useCallback(
    (nextValue: number) => {
      const clampedValue = clampDiscreteSliderValue(nextValue, MIN_VALUE, MAX_VALUE);
      roundedValue.value = clampedValue;
      rawValue.value = clampedValue;
      hasSelection.value = true;
      commitSelectedValue(clampedValue);
    },
    [commitSelectedValue, hasSelection, rawValue, roundedValue],
  );

  const handleSliderKeyDown = useCallback(
    (key: string) => {
      const currentValue = value ?? MIN_VALUE;
      if (key === 'ArrowRight' || key === 'ArrowUp') {
        selectValue(currentValue + 1);
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowDown') {
        selectValue(currentValue - 1);
        return;
      }
      if (key === 'Home') {
        selectValue(MIN_VALUE);
        return;
      }
      if (key === 'End') {
        selectValue(MAX_VALUE);
      }
    },
    [selectValue, value],
  );

  return (
    <View
      style={[styles.container, expandGestureArea && styles.containerExpanded]}
      testID={`metric-${metricId}`}
    >
      <View style={styles.header}>
        {showInfoButton ? (
          <Pressable
            ref={infoRef}
            accessibilityLabel={`Learn more about ${descriptor.label}. ${descriptor.definition}`}
            accessibilityRole="button"
            focusable
            hitSlop={10}
            onPress={() => openDescriptionFrom(infoRef)}
            style={styles.labelButton}
            testID={`metric-${metricId}-info`}
          >
            <Text nativeID={labelId} style={styles.label}>
              {descriptor.label.replace(/\s*Score$/i, '')}
            </Text>
          </Pressable>
        ) : (
          <Text nativeID={labelId} style={styles.label}>
            {descriptor.label.replace(/\s*Score$/i, '')}
          </Text>
        )}
        {onLearnMore ? (
          <Pressable
            accessibilityLabel={`Learn more about ${TRADEMARK_NAME}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onLearnMore}
            style={styles.learnMoreButton}
            testID={`metric-${metricId}-learn-more`}
          >
            <Text style={styles.learnMoreButtonLabel}>Learn more</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.definition}>
        {descriptor.definition.split('\n')[0]}
      </Text>

      <GestureDetector gesture={sliderGesture}>
        <View
          accessibilityRole={'adjustable' as any}
          accessibilityLabel={descriptor.label}
          accessibilityValue={{
            min: MIN_VALUE,
            max: MAX_VALUE,
            now: roundedActiveValue,
            text: sliderLabel,
          }}
          accessibilityActions={[
            { name: 'increment', label: 'Increase rating' },
            { name: 'decrement', label: 'Decrease rating' },
          ]}
          // Web only: `focusable` is what makes the meter keyboard-reachable for the
          // onKeyDown handler below. On Android it installs a native OnClickListener,
          // which makes this ViewGroup clickable and lets View.onTouchEvent consume the
          // touch stream out from under the GestureDetector. On iOS it is inert.
          focusable={Platform.OS === 'web'}
          onAccessibilityAction={(event: any) =>
            handleSliderKeyDown(
              event?.nativeEvent?.actionName === 'increment'
                ? 'ArrowRight'
                : 'ArrowLeft',
            )
          }
          onKeyDown={(event: any) =>
            handleSliderKeyDown(event?.nativeEvent?.key ?? event?.key ?? '')
          }
          onLayout={(event) => {
            const nextWidth = event.nativeEvent.layout.width;
            trackWidth.value = nextWidth;
            setMeasuredWidth((current) =>
              Math.abs(current - nextWidth) > 1 ? nextWidth : current,
            );
          }}
          style={[
            styles.gestureArea,
            expandGestureArea && styles.gestureAreaExpanded,
          ]}
          testID={`metric-${metricId}-slider`}
          {...({
            role: 'slider',
            'aria-label': descriptor.label,
            'aria-labelledby': labelId,
            'aria-valuemin': MIN_VALUE,
            'aria-valuemax': MAX_VALUE,
            'aria-valuenow':
              value === null && displayInteger === null && !isDragging
                ? undefined
                : roundedActiveValue,
            'aria-valuetext': sliderLabel,
          } as any)}
        >
          <View
            style={[
              styles.meterTouchArea,
              {
                minHeight: meterLayout.meterMinHeight,
                paddingHorizontal: meterLayout.meterPaddingHorizontal,
                paddingTop: meterLayout.meterPaddingTop,
              },
            ]}
            pointerEvents="none"
            testID={`metric-${metricId}-slider-visual`}
          >
            <View
              pointerEvents="none"
              style={[
                styles.towerRow,
                {
                  gap: meterLayout.towerGap,
                  minHeight: meterLayout.towerRowMinHeight,
                },
              ]}
              testID={`metric-${metricId}-tower-row`}
            >
              {TOWER_VALUES.map((score) => (
                <MeterTower
                  dimBorderColor={dimTowerBorderColor}
                  dimColor={dimTowerColor}
                  filled={score <= visibleSelectedValue}
                  key={score}
                  layout={meterLayout}
                  metricId={metricId}
                  score={score}
                  selected={visibleSelectedValue === score}
                  styles={styles}
                />
              ))}
            </View>
          </View>
          <View style={styles.hintRow}>
            {showDragHint ? (
              <Animated.View
                style={[
                  styles.dragHintPointer,
                  {
                    opacity: dragHintOpacity,
                    transform: [{ translateX: dragHintTranslateX }],
                  },
                ]}
                testID={`metric-${metricId}-drag-hint`}
              >
                <Pointer color={VITALITY_BRAND_GREEN} size={24} />
              </Animated.View>
            ) : (
              <Pointer color={VITALITY_BRAND_GREEN} size={24} />
            )}
            <Text style={styles.hintText}>Drag or tap to choose 0-10</Text>
          </View>

          <View style={styles.scoreBlock}>
            <Text style={styles.scoreValue}>{scoreValueLabel}</Text>
          </View>

          <View
            style={styles.selectedDescriptor}
            testID={`metric-${metricId}-descriptor`}
          >
            {selectedDescriptor ? (
              <DescriptorCopyText
                align="center"
                bracketStyle={styles.selectedDescriptorBracket}
                emphasisTarget="primary"
                lineStyle={styles.selectedDescriptorLine}
                primaryStyle={styles.selectedDescriptorTitle}
                text={selectedDescriptor}
                toneColor={VITALITY_BRAND_GREEN}
              />
            ) : (
              <Text style={styles.selectedDescriptorPlaceholder}>
                Choose the level that best matches today.
              </Text>
            )}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

const blendHexColor = (hex: string, targetHex: string, amount: number) => {
  const source = parseHexColor(hex);
  const target = parseHexColor(targetHex);
  const mix = (from: number, to: number) =>
    Math.round(from + (to - from) * amount);

  return `#${[mix(source.r, target.r), mix(source.g, target.g), mix(source.b, target.b)]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
};

const parseHexColor = (hex: string) => {
  const normalized = hex.replace('#', '');
  const expanded =
    normalized.length === 3
      ? normalized
          .split('')
          .map((value) => `${value}${value}`)
          .join('')
      : normalized;

  return {
    r: Number.parseInt(expanded.slice(0, 2), 16),
    g: Number.parseInt(expanded.slice(2, 4), 16),
    b: Number.parseInt(expanded.slice(4, 6), 16),
  };
};

const TOWER_GRADIENT_LIGHT = '#7CC07C';
const TOWER_GRADIENT_DARK = '#2E5530';

const towerColorForScore = (score: number) =>
  blendHexColor(
    TOWER_GRADIENT_LIGHT,
    TOWER_GRADIENT_DARK,
    (score - MIN_VALUE) / (MAX_VALUE - MIN_VALUE),
  );

const TOWER_COLORS = TOWER_VALUES.map(towerColorForScore);

type MeterTowerProps = {
  dimBorderColor: string;
  dimColor: string;
  filled: boolean;
  layout: VitalityMeterLayout;
  metricId: EnergyScoreKey;
  score: number;
  selected: boolean;
  styles: ReturnType<typeof createStyles>;
};

// Memoized so a drag step re-renders only the towers whose fill or selection
// changed, not all eleven.
const MeterTower = memo(function MeterTower({
  dimBorderColor,
  dimColor,
  filled,
  layout,
  metricId,
  score,
  selected,
  styles,
}: MeterTowerProps) {
  const towerColor = TOWER_COLORS[score - MIN_VALUE];

  return (
    <View style={styles.towerColumn}>
      <View
        style={[
          styles.tower,
          selected && styles.towerSelected,
          {
            height: Math.round((48 + score * 8) * layout.towerHeightScale),
            backgroundColor: filled ? towerColor : dimColor,
            borderBottomLeftRadius: layout.towerRadiusBottom,
            borderBottomRightRadius: layout.towerRadiusBottom,
            borderColor: filled ? towerColor : dimBorderColor,
            borderTopLeftRadius: layout.towerRadiusTop,
            borderTopRightRadius: layout.towerRadiusTop,
            paddingBottom: layout.towerPaddingBottom,
          },
        ]}
        testID={`metric-${metricId}-tower-${score}`}
      >
        <Text
          style={[
            styles.towerValue,
            {
              color: filled ? '#FFFFFF' : VITALITY_BRAND_GREEN,
              fontSize: layout.towerValueFontSize,
              lineHeight: layout.towerValueLineHeight,
            },
          ]}
        >
          {score}
        </Text>
      </View>
    </View>
  );
});

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      gap: 18,
    },
    containerExpanded: {
      flex: 1,
    },
    header: {
      alignItems: 'center',
      gap: 10,
      paddingTop: 10,
    },
    labelButton: {
      alignSelf: 'stretch',
    },
    label: {
      color: palette.text,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '800',
      fontFamily: 'NotoSans_700Bold',
      textAlign: 'center',
    },
    learnMoreButton: {
      minHeight: 34,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    learnMoreButtonLabel: {
      color: VITALITY_BRAND_GREEN,
      fontSize: 12,
      fontWeight: '800',
    },
    definition: {
      color: palette.textMuted,
      fontSize: 16,
      lineHeight: 24,
      textAlign: 'center',
    },
    scoreBlock: {
      alignItems: 'center',
      gap: 4,
    },
    scoreValue: {
      color: VITALITY_BRAND_GREEN,
      fontSize: 50,
      lineHeight: 52,
      fontWeight: '600',
      fontFamily: Platform.select({
        ios: 'Times New Roman',
        android: 'serif',
        default: 'Inter_700Bold',
      }),
    },
    gestureArea: {
      alignSelf: 'stretch',
      width: '100%',
      gap: 18,
    },
    gestureAreaExpanded: {
      flex: 1,
    },
    meterTouchArea: {
      justifyContent: 'center',
      alignSelf: 'stretch',
      width: '100%',
    },
    towerRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      width: '100%',
    },
    towerColumn: {
      flex: 1,
      alignItems: 'stretch',
      justifyContent: 'flex-end',
    },
    tower: {
      borderWidth: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    towerSelected: {
      transform: [{ translateY: -4 }],
      shadowColor: '#0f172a',
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 8 },
      elevation: 4,
    },
    towerValue: {
      fontWeight: '700',
      fontFamily: 'SpaceMono',
    },
    hintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    hintText: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500',
    },
    dragHintPointer: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectedDescriptor: {
      minHeight: 52,
      justifyContent: 'center',
      alignItems: 'center',
    },
    selectedDescriptorLine: {
      textAlign: 'center',
    },
    selectedDescriptorTitle: {
      fontSize: 22,
      lineHeight: 28,
      fontWeight: '800',
    },
    selectedDescriptorBracket: {
      color: palette.textMuted,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400',
    },
    selectedDescriptorPlaceholder: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
      textAlign: 'center',
    },
  });
