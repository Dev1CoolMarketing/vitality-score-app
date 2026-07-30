import { useCallback, useMemo, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Info } from 'lucide-react-native';

import {
  sliderTrackWebStyle,
  useDiscreteSliderController,
} from '@/hooks/useDiscreteSliderController';
import { DISCRETE_SLIDER_TUNING } from '@/lib/discreteSlider';
import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';


type RatingSliderProps = {
  description?: string;
  errorMessage?: string;
  hideFooterLabels?: boolean;
  highLabel?: string;
  hint?: string;
  label: string;
  lowLabel?: string;
  max: number;
  midLabel?: string;
  min: number;
  onChange: (value: number) => void;
  onClear?: () => void;
  selectedDescriptor?: string | null;
  showThumbValue?: boolean;
  testID?: string;
  value: number | null;
  valueLabel?: string;
  visualSize?: 'default' | 'large';
};

const toScoreColor = (value: number, min: number, max: number) => {
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = (clamped - min) / Math.max(1, max - min);
  const start = { r: 239, g: 68, b: 68 };
  const mid = { r: 250, g: 204, b: 21 };
  const end = { r: 34, g: 197, b: 94 };
  const mix = (from: number, to: number, t: number) =>
    Math.round(from + (to - from) * t);
  const segment = ratio <= 0.5 ? 'low' : 'high';
  const localRatio = ratio <= 0.5 ? ratio / 0.5 : (ratio - 0.5) / 0.5;
  const from = segment === 'low' ? start : mid;
  const to = segment === 'low' ? mid : end;
  return `#${[
    mix(from.r, to.r, localRatio),
    mix(from.g, to.g, localRatio),
    mix(from.b, to.b, localRatio),
  ]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
};

export default function RatingSlider({
  description,
  errorMessage,
  hideFooterLabels = false,
  highLabel,
  hint,
  label,
  lowLabel,
  max,
  midLabel,
  min,
  onChange,
  onClear,
  selectedDescriptor,
  showThumbValue = false,
  testID,
  value,
  valueLabel,
  visualSize = 'default',
}: RatingSliderProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const displayValue =
    valueLabel ?? (value === null ? 'Not set' : `${value}/${max}`);
  const midFooterLabel = midLabel ?? '';
  const [hintOpen, setHintOpen] = useState(false);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [manualEntryValue, setManualEntryValue] = useState('');
  const [manualEntryError, setManualEntryError] = useState('');
  const [labelMain, labelExtra] = useMemo(() => {
    const match = label.match(/^(.*?)(?:\s*\((.+)\))?$/);
    if (!match) return [label, ''] as const;
    return [match[1]?.trim() || label, match[2]?.trim() || ''] as const;
  }, [label]);
  const isLargeSlider = visualSize === 'large';
  const thumbSize = isLargeSlider ? 40 : 26;
  const trackHeight = isLargeSlider ? 18 : 14;
  const {
    displayInteger,
    fillWidth,
    isDragging,
    panHandlers,
    selectValue,
    setTrackWidth,
    thumbLeft,
  } = useDiscreteSliderController({
    max,
    min,
    onChange,
    snapThreshold: DISCRETE_SLIDER_TUNING.snapThreshold,
    thumbSize,
    value,
  });
  const integerForVisuals = displayInteger ?? value ?? min;
  const fillColor =
    value === null && displayInteger === null
      ? '#C9C2B1'
      : toScoreColor(integerForVisuals, min, max);
  const keyboardAccessibilityProps =
    Platform.OS === 'web'
      ? ({
          onKeyDown: (event: any) =>
            handleSliderKeyDown(event?.nativeEvent?.key ?? event?.key ?? ''),
        } as const)
      : undefined;

  const handleSliderKeyDown = useCallback(
    (key: string) => {
      const currentValue = value ?? min;
      if (key === 'ArrowRight' || key === 'ArrowUp') {
        selectValue(currentValue + 1);
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowDown') {
        selectValue(currentValue - 1);
        return;
      }
      if (key === 'Home') {
        selectValue(min);
        return;
      }
      if (key === 'End') {
        selectValue(max);
      }
    },
    [max, min, selectValue, value],
  );

  const openManualEntry = useCallback(() => {
    setManualEntryError('');
    setManualEntryValue(value === null ? '' : String(value));
    setManualEntryOpen(true);
  }, [value]);

  const closeManualEntry = useCallback(() => {
    setManualEntryOpen(false);
    setManualEntryError('');
    setManualEntryValue('');
  }, []);

  const saveManualEntry = useCallback(() => {
    const trimmed = manualEntryValue.trim();
    if (!trimmed) {
      setManualEntryError(`Enter a value between ${min} and ${max}.`);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setManualEntryError('Enter a valid number.');
      return;
    }
    selectValue(Math.round(parsed));
    closeManualEntry();
  }, [closeManualEntry, manualEntryValue, max, min, selectValue]);

  return (
    <View style={[styles.sliderBlock, errorMessage && styles.sliderBlockError]}>
      <View style={styles.sliderHeader}>
        <View style={styles.sliderHeaderTitle}>
          <View style={styles.labelStack}>
            <View style={styles.labelRow}>
              <Text style={[styles.fieldLabel, styles.sliderLabelText]}>
                {labelMain}
              </Text>
            </View>
            {labelExtra ? (
              <Text style={styles.labelSubtle}>{labelExtra}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.sliderHeaderActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Enter ${label} manually`}
            onPress={openManualEntry}
            style={styles.sliderValueButton}
          >
            <Text style={styles.sliderValue}>{displayValue}</Text>
          </Pressable>
          {hint ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${label} instructions`}
              onPress={() => setHintOpen((current) => !current)}
              onHoverIn={() => setHintOpen(true)}
              onHoverOut={() => setHintOpen(false)}
              style={styles.sliderInfoButton}
            >
              <Info size={12} color="#0F140E" />
            </Pressable>
          ) : null}
          {onClear && value !== null ? (
            <Pressable
              accessibilityRole="button"
              onPress={onClear}
              style={styles.clearButton}
            >
              <Text style={styles.clearLabel}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {description && !hint ? (
        <Text style={styles.bodySubtle}>{description}</Text>
      ) : null}
      {hint && hintOpen ? (
        <Pressable
          onHoverIn={() => setHintOpen(true)}
          onHoverOut={() => setHintOpen(false)}
          style={styles.hintFloating}
        >
          <Text style={styles.hintText}>{hint}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setHintOpen(false)}
            style={styles.hintClose}
          >
            <Text style={styles.hintCloseLabel}>Close</Text>
          </Pressable>
        </Pressable>
      ) : null}
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{
          min,
          max,
          now: integerForVisuals,
        }}
        accessibilityActions={[
          { name: 'increment', label: 'Increase rating' },
          { name: 'decrement', label: 'Decrease rating' },
        ]}
        onAccessibilityAction={(event: any) =>
          handleSliderKeyDown(
            event?.nativeEvent?.actionName === 'increment'
              ? 'ArrowRight'
              : 'ArrowLeft',
          )
        }
        {...({
          // Web-only prop, absent from RN's View typings.
          onKeyDown: (event: any) =>
            handleSliderKeyDown(event?.nativeEvent?.key ?? event?.key ?? ''),
        } as object)}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        style={[
          styles.sliderTrack,
          isLargeSlider && styles.sliderTrackLarge,
          sliderTrackWebStyle,
        ]}
        testID={testID}
        {...panHandlers}
        {...(keyboardAccessibilityProps as any)}
      >
        <View
          pointerEvents="none"
          style={[styles.sliderRail, { height: trackHeight }]}
        >
          <Animated.View
            style={[
              styles.sliderRailFill,
              { width: fillWidth, backgroundColor: fillColor },
            ]}
          />
          <Animated.View
            style={[
              styles.sliderThumb,
              isLargeSlider && styles.sliderThumbLarge,
              {
                left: thumbLeft,
                borderColor: fillColor,
                width: thumbSize,
                height: thumbSize,
                top: -(thumbSize - trackHeight) / 2,
              },
            ]}
          >
            {showThumbValue ? (
              <Text
                style={[
                  styles.sliderThumbValue,
                  isLargeSlider && styles.sliderThumbValueLarge,
                ]}
              >
                {value === null && !isDragging
                  ? '–'
                  : String(integerForVisuals)}
              </Text>
            ) : null}
          </Animated.View>
        </View>
      </View>
      {!hideFooterLabels ? (
        <View style={styles.sliderFooter}>
          <Text style={styles.sliderFootnote}>{lowLabel ?? String(min)}</Text>
          {midFooterLabel ? (
            <Text style={[styles.sliderFootnote, styles.sliderFootnoteCenter]}>
              {midFooterLabel}
            </Text>
          ) : null}
          <Text style={[styles.sliderFootnote, styles.sliderFootnoteRight]}>
            {highLabel ?? String(max)}
          </Text>
        </View>
      ) : null}
      {selectedDescriptor ? (
        <Text style={[styles.sliderSelectedDescriptor, { color: fillColor }]}>
          {selectedDescriptor}
        </Text>
      ) : null}
      {errorMessage ? (
        <Text style={styles.fieldErrorText}>{errorMessage}</Text>
      ) : null}
      <Modal
        visible={manualEntryOpen}
        transparent
        animationType="fade"
        onRequestClose={closeManualEntry}
      >
        <View style={styles.manualEntryOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={closeManualEntry}
          />
          <View style={styles.manualEntryCard}>
            <Text style={styles.sectionTitle}>Enter score</Text>
            <Text style={styles.bodySubtle}>
              {label} accepts whole numbers from {min} to {max}.
            </Text>
            <TextInput
              value={manualEntryValue}
              onChangeText={(next) => {
                setManualEntryValue(next);
                if (manualEntryError) {
                  setManualEntryError('');
                }
              }}
              keyboardType="number-pad"
              autoFocus
              selectTextOnFocus
              maxLength={3}
              placeholder={`${min}-${max}`}
              placeholderTextColor="#5F695C"
              style={[
                styles.manualEntryInput,
                manualEntryError && styles.manualEntryInputError,
              ]}
            />
            {manualEntryError ? (
              <Text style={styles.fieldErrorText}>{manualEntryError}</Text>
            ) : null}
            <View style={styles.manualEntryActions}>
              <Pressable
                accessibilityRole="button"
                onPress={closeManualEntry}
                style={styles.manualEntryButton}
              >
                <Text style={styles.manualEntryButtonLabel}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={saveManualEntry}
                style={styles.manualEntryButtonPrimary}
              >
                <Text style={styles.manualEntryButtonPrimaryLabel}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  sliderBlock: {
    gap: 12,
  },
  sliderBlockError: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
    padding: 12,
  },
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  sliderHeaderTitle: {
    flex: 1,
  },
  labelStack: {
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sliderLabelText: {
    flexShrink: 1,
  },
  labelSubtle: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  sliderHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sliderInfoButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
  },
  clearLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  bodySubtle: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  hintFloating: {
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 14,
  },
  hintText: {
    color: palette.text,
    fontSize: 13,
    lineHeight: 20,
  },
  hintClose: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
  },
  hintCloseLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  sliderValue: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  sliderValueButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sliderTrack: {
    paddingVertical: 16,
    justifyContent: 'center',
  },
  sliderTrackLarge: {
    paddingVertical: 18,
  },
  sliderRail: {
    borderRadius: 999,
    backgroundColor: palette.border,
    position: 'relative',
    justifyContent: 'center',
  },
  sliderRailFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  sliderThumb: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 3,
    backgroundColor: palette.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F140E',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sliderThumbLarge: {
    borderWidth: 4,
  },
  sliderThumbValue: {
    fontSize: 10,
    fontWeight: '800',
    color: palette.text,
    textAlign: 'center',
  },
  sliderThumbValueLarge: {
    fontSize: 13,
  },
  sliderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  sliderFootnote: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  sliderFootnoteCenter: {
    textAlign: 'center',
  },
  sliderFootnoteRight: {
    textAlign: 'right',
  },
  sliderSelectedDescriptor: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  fieldErrorText: {
    color: palette.dangerText,
    fontSize: 13,
    lineHeight: 19,
  },
  manualEntryOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 20, 14, 0.35)',
    padding: 24,
  },
  manualEntryCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    backgroundColor: palette.backgroundElevated,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: palette.border,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  manualEntryInput: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: palette.text,
    fontSize: 16,
    fontWeight: '600',
  },
  manualEntryInputError: {
    borderColor: '#FCA5A5',
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
  },
  manualEntryActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  manualEntryButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
  },
  manualEntryButtonLabel: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  manualEntryButtonPrimary: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#0F140E',
  },
  manualEntryButtonPrimaryLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private helpers render only beneath the default export, which
// subscribes to the theme and syncs these bindings at render time.
// eslint-disable-next-line prefer-const
let palette: AppPalette = darkPalette;
// eslint-disable-next-line prefer-const
let styles = themedStyles.dark;
