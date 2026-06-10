import { useCallback, useMemo, useRef, type RefObject } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Info, Pointer } from 'lucide-react-native';

import type { MetricDescriptor } from '@/components/vitality/config';
import DescriptorCopyText from '@/components/vitality/DescriptorCopyText';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useDiscreteSliderController } from '@/hooks/useDiscreteSliderController';
import { DISCRETE_SLIDER_TUNING } from '@/lib/discreteSlider';
import type { AppPalette } from '@/lib/theme/appTheme';
import type { EnergyScoreKey } from '@/lib/vitality';

type MetricRowProps = {
  accentColor: string;
  accentTint: string;
  categoryLabel?: string;
  descriptor: MetricDescriptor;
  metricId: EnergyScoreKey;
  onChange: (value: number) => void;
  onOpenDescription: (
    metricId: EnergyScoreKey,
    restoreFocus?: (() => void) | null,
  ) => void;
  showInfoButton?: boolean;
  value: number | null;
};

const MIN_VALUE = 0;
const MAX_VALUE = 10;
const THUMB_SIZE = 40;
const TOWER_VALUES = Array.from({ length: MAX_VALUE - MIN_VALUE + 1 }, (_, index) =>
  MIN_VALUE + index,
);

export default function MetricRow({
  accentColor,
  categoryLabel,
  descriptor,
  metricId,
  onChange,
  onOpenDescription,
  showInfoButton = true,
  value,
}: MetricRowProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const infoRef = useRef<any>(null);
  const labelId = `metric-label-${metricId}`;
  const {
    displayInteger,
    isDragging,
    panHandlers,
    selectValue,
    setTrackWidth,
  } = useDiscreteSliderController({
    max: MAX_VALUE,
    min: MIN_VALUE,
    onChange,
    snapThreshold: DISCRETE_SLIDER_TUNING.snapThreshold,
    thumbSize: THUMB_SIZE,
    value,
  });
  const roundedActiveValue = displayInteger ?? value ?? MIN_VALUE;
  const selectedValue =
    value === null && displayInteger === null ? null : roundedActiveValue;
  const scoreValueLabel = selectedValue === null ? '—' : String(selectedValue);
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
  const selectedTowerColor = blendHexColor(
    accentColor,
    palette.background === '#0F140E' ? palette.background : palette.text,
    0.18,
  );
  const dimTowerColor = palette.surfaceMuted;
  const dimTowerBorderColor = palette.border;

  const openDescriptionFrom = useCallback(
    (ref: RefObject<any>) => {
      onOpenDescription(metricId, () => ref.current?.focus?.());
    },
    [metricId, onOpenDescription],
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
    <View style={styles.container} testID={`metric-${metricId}`}>
      <View style={styles.metaRow}>
        {categoryLabel ? (
          <Text numberOfLines={1} style={[styles.categoryLabel, { color: accentColor }]}>
            {categoryLabel.toUpperCase()}
          </Text>
        ) : null}
        {showInfoButton ? (
          <Pressable
            ref={infoRef}
            accessibilityLabel={`${descriptor.label}. ${descriptor.definition}`}
            accessibilityRole="button"
            focusable
            hitSlop={10}
            onPress={() => openDescriptionFrom(infoRef)}
            style={styles.infoButton}
            testID={`metric-${metricId}-info`}
          >
            <Info color={palette.text} size={16} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.header}>
        <Text nativeID={labelId} style={styles.label}>
          {descriptor.label.replace(/\s*Score$/i, '')}
        </Text>
      </View>

      <Text style={styles.definition}>
        {descriptor.definition.split('\n')[0]}
      </Text>

      <View
        accessibilityRole={'adjustable' as any}
        accessibilityLabel={descriptor.label}
        accessibilityValue={{
          min: MIN_VALUE,
          max: MAX_VALUE,
          now: displayInteger ?? value ?? MIN_VALUE,
          text: sliderLabel,
        }}
        accessibilityActions={[
          { name: 'increment', label: 'Increase rating' },
          { name: 'decrement', label: 'Decrease rating' },
        ]}
        focusable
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
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        style={styles.meterTouchArea}
        testID={`metric-${metricId}-slider`}
        {...panHandlers}
        {...({
          role: 'slider',
          'aria-label': descriptor.label,
          'aria-labelledby': labelId,
          'aria-valuemin': MIN_VALUE,
          'aria-valuemax': MAX_VALUE,
          'aria-valuenow':
            value === null && !isDragging ? undefined : roundedActiveValue,
          'aria-valuetext': sliderLabel,
        } as any)}
      >
        <View pointerEvents="none" style={styles.towerRow}>
          {TOWER_VALUES.map((score) => {
            const filled = selectedValue !== null && score <= selectedValue;
            const selected = selectedValue === score;
            const towerColor = towerColorForScore(score);

            return (
              <View key={score} style={styles.towerColumn}>
                <View
                  style={[
                    styles.tower,
                    selected && styles.towerSelected,
                    {
                      height: 48 + score * 8,
                      backgroundColor: filled ? towerColor : dimTowerColor,
                      borderColor: filled ? towerColor : dimTowerBorderColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.towerValue,
                      {
                        color: filled ? '#FFFFFF' : palette.textMuted,
                      },
                    ]}
                  >
                    {score}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.hintRow}>
        <Pointer color={accentColor} size={24} />
        <Text style={styles.hintText}>Drag or tap to choose 0-10</Text>
      </View>

      <View style={styles.scoreBlock}>
        <Text
          style={[
            styles.scoreValue,
            selectedValue !== null && { color: selectedTowerColor },
          ]}
        >
          {scoreValueLabel}
        </Text>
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
            toneColor={accentColor}
          />
        ) : (
          <Text style={styles.selectedDescriptorPlaceholder}>
            Choose the level that best matches today.
          </Text>
        )}
      </View>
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

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      gap: 18,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    categoryLabel: {
      fontSize: 12,
      fontWeight: '700',
      fontFamily: 'SpaceMono',
      letterSpacing: 2.1,
      textTransform: 'uppercase',
      flex: 1,
      flexShrink: 1,
    },
    header: {
      alignItems: 'center',
    },
    label: {
      color: palette.text,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '800',
      fontFamily: 'NotoSans_700Bold',
      textAlign: 'center',
    },
    infoButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      marginLeft: 'auto',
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
      color: palette.textMuted,
      fontSize: 50,
      lineHeight: 52,
      fontWeight: '600',
      fontFamily: Platform.select({
        ios: 'Times New Roman',
        android: 'serif',
        default: 'Inter_700Bold',
      }),
    },
    meterTouchArea: {
      minHeight: 150,
      justifyContent: 'center',
      paddingHorizontal: 2,
      paddingTop: 2,
      alignSelf: 'stretch',
      width: '100%',
    },
    towerRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 6,
      minHeight: 136,
      width: '100%',
    },
    towerColumn: {
      flex: 1,
      alignItems: 'stretch',
      justifyContent: 'flex-end',
    },
    tower: {
      borderWidth: 1,
      borderRadius: 16,
      justifyContent: 'flex-end',
      alignItems: 'center',
      paddingBottom: 12,
    },
    towerSelected: {
      transform: [{ translateY: -4 }],
      shadowColor: '#0F140E',
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 8 },
      elevation: 4,
    },
    towerValue: {
      fontSize: 14,
      lineHeight: 16,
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
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '400',
    },
    selectedDescriptorPlaceholder: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
      textAlign: 'center',
    },
  });
