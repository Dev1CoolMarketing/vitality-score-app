import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, Minus, Plus } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import FormFactorPicker from '@/components/dose-log/FormFactorPicker';
import NumberPadSheet from '@/components/dose-log/NumberPadSheet';
import {
  formFactorLabels,
  formFactorUnitLabels,
} from '@/components/dose-log/constants';
import type { HormoneFormFactor } from '@/lib/api/hormoneLogs';

type AmountStepperProps = {
  amountError?: string;
  formFactor: HormoneFormFactor;
  formFactorError?: string;
  onChangeAmount: (value: string) => void;
  onChangeFormFactor: (value: HormoneFormFactor) => void;
  value: string;
};

const MIN_AMOUNT = 0;
const MAX_AMOUNT = 99999;
const ENTRY_PATTERN = /^\d*(?:\.\d{0,3})?$/;

const roundToStepPrecision = (value: number) => {
  return Number(value.toFixed(3));
};

const formatDoseValue = (value: number) => {
  return roundToStepPrecision(value).toString();
};

const parseDoseValue = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const getDoseStep = (value: number | null) => {
  const reference = value && value > 0 ? value : 0;
  if (reference <= 10) return 0.5;
  if (reference <= 50) return 5;
  if (reference <= 500) return 25;
  if (reference <= 5000) return 500;
  return 1000;
};

const isAlignedToStep = (value: number, step: number) => {
  const steps = value / step;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
};

const snapDoseValue = (currentValue: number, step: number, direction: 1 | -1) => {
  const safeValue = Math.max(MIN_AMOUNT, Math.min(MAX_AMOUNT, currentValue));
  if (direction > 0) {
    const nextValue = isAlignedToStep(safeValue, step)
      ? safeValue + step
      : Math.ceil(safeValue / step) * step;
    return roundToStepPrecision(Math.min(MAX_AMOUNT, nextValue));
  }
  const nextValue = isAlignedToStep(safeValue, step)
    ? safeValue - step
    : Math.floor(safeValue / step) * step;
  return roundToStepPrecision(Math.max(MIN_AMOUNT, nextValue));
};

export default function AmountStepper({
  amountError,
  formFactor,
  formFactorError,
  onChangeAmount,
  onChangeFormFactor,
  value,
}: AmountStepperProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftAmount, setDraftAmount] = useState(value);
  const [draftError, setDraftError] = useState('');
  const repeatTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setDraftAmount(value);
  }, [value]);

  const numericValue = useMemo(() => parseDoseValue(value), [value]);
  const stepAmount = useMemo(() => getDoseStep(numericValue), [numericValue]);

  const clearRepeater = useCallback(() => {
    if (repeatTimeoutRef.current) {
      clearTimeout(repeatTimeoutRef.current);
      repeatTimeoutRef.current = null;
    }
    if (repeatIntervalRef.current) {
      clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
  }, []);

  useEffect(() => clearRepeater, [clearRepeater]);

  const changeByStep = useCallback(
    (direction: 1 | -1) => {
      const nextValue = snapDoseValue(numericValue ?? 0, stepAmount, direction);
      onChangeAmount(formatDoseValue(nextValue));
    },
    [numericValue, onChangeAmount, stepAmount],
  );

  const startRepeat = useCallback(
    (direction: 1 | -1) => {
      changeByStep(direction);
      clearRepeater();
      repeatTimeoutRef.current = setTimeout(() => {
        repeatIntervalRef.current = setInterval(() => {
          changeByStep(direction);
        }, 80);
      }, 400);
    },
    [changeByStep, clearRepeater],
  );

  const handleDraftChange = useCallback((nextValue: string) => {
    if (!ENTRY_PATTERN.test(nextValue)) return;
    setDraftAmount(nextValue);
    if (draftError) {
      setDraftError('');
    }
  }, [draftError]);

  const handleSaveDraft = useCallback(() => {
    const trimmed = draftAmount.trim();
    if (!trimmed) {
      setDraftError('Enter an amount greater than 0.');
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraftError('Enter a valid amount.');
      return;
    }
    if (parsed > MAX_AMOUNT) {
      setDraftError(`Amount must be ${MAX_AMOUNT} or less.`);
      return;
    }
    onChangeAmount(formatDoseValue(parsed));
    setDraftError('');
    setManualEntryOpen(false);
  }, [draftAmount, onChangeAmount]);

  const helperLabel = useMemo(() => {
    return Number.isInteger(stepAmount)
      ? `${stepAmount}`
      : formatDoseValue(stepAmount);
  }, [stepAmount]);
  const amountUnitLabel = formFactorUnitLabels[formFactor];

  return (
    <View style={styles.section}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Amount ({amountUnitLabel})</Text>
        <Text style={styles.helperText}>
          +/− steps by {helperLabel} {amountUnitLabel}
        </Text>
      </View>

      <View style={styles.stepperRow}>
        <Pressable
          accessibilityLabel="Decrease amount"
          accessibilityRole="button"
          onPressIn={() => startRepeat(-1)}
          onPressOut={clearRepeater}
          style={styles.stepButton}
        >
          <Minus color={palette.text} size={18} />
        </Pressable>

        <Pressable
          accessibilityLabel="Edit amount"
          accessibilityRole="button"
          onPress={() => {
            setDraftAmount(value);
            setDraftError('');
            setManualEntryOpen(true);
          }}
          style={styles.amountButton}
        >
          <Text style={styles.amountValue}>
            {numericValue === null ? '—' : formatDoseValue(numericValue)}
          </Text>
        </Pressable>

        <Pressable
          accessibilityLabel="Increase amount"
          accessibilityRole="button"
          onPressIn={() => startRepeat(1)}
          onPressOut={clearRepeater}
          style={styles.stepButton}
        >
          <Plus color={palette.text} size={18} />
        </Pressable>
      </View>

      <Pressable
        accessibilityLabel={`Form factor: ${formFactorLabels[formFactor]}. Tap to change.`}
        accessibilityRole="button"
        onPress={() => setPickerOpen(true)}
        style={[
          styles.formFactorPill,
          formFactorError && styles.formFactorPillError,
        ]}
      >
        <Text style={styles.formFactorLabel}>{formFactorLabels[formFactor]}</Text>
        <ChevronDown color={palette.textMuted} size={16} />
      </Pressable>

      {amountError ? <Text style={styles.errorText}>{amountError}</Text> : null}
      {formFactorError ? (
        <Text style={styles.errorText}>{formFactorError}</Text>
      ) : null}

      <NumberPadSheet
        errorMessage={draftError}
        hint={`Use up to 3 decimals for ${amountUnitLabel} entry.`}
        onCancel={() => {
          setDraftError('');
          setManualEntryOpen(false);
        }}
        onChangeText={handleDraftChange}
        onSave={handleSaveDraft}
        title={`Enter amount (${amountUnitLabel})`}
        value={draftAmount}
        visible={manualEntryOpen}
      />

      <FormFactorPicker
        onClose={() => setPickerOpen(false)}
        onSelect={onChangeFormFactor}
        value={formFactor}
        visible={pickerOpen}
      />
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  section: {
    gap: 12,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  helperText: {
    color: palette.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  stepButton: {
    width: 40,
    minHeight: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountButton: {
    minWidth: 140,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountValue: {
    color: palette.text,
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
  },
  formFactorPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  formFactorPillError: {
    borderColor: palette.danger,
  },
  formFactorLabel: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    color: palette.dangerText,
    fontSize: 14,
    lineHeight: 20,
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
