import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import AmountStepper from '@/components/dose-log/AmountStepper';
import type { HormoneFormFactor } from '@/lib/api/hormoneLogs';

type DoseLogStepOneProps = {
  amountError?: string;
  dateTimeError?: string;
  formFactor: HormoneFormFactor;
  formFactorError?: string;
  note: string;
  noteOpen: boolean;
  onChangeAmount: (value: string) => void;
  onChangeFormFactor: (value: HormoneFormFactor) => void;
  onChangeNote: (value: string) => void;
  onOpenDateTimePicker: () => void;
  onToggleNote: () => void;
  resolvedTimestampLabel: string;
  value: string;
};

export default function DoseLogStepOne({
  amountError,
  dateTimeError,
  formFactor,
  formFactorError,
  note,
  noteOpen,
  onChangeAmount,
  onChangeFormFactor,
  onChangeNote,
  onOpenDateTimePicker,
  onToggleNote,
  resolvedTimestampLabel,
  value,
}: DoseLogStepOneProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const showNoteInput = noteOpen || Boolean(note.trim());

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <AmountStepper
          amountError={amountError}
          formFactor={formFactor}
          formFactorError={formFactorError}
          onChangeAmount={onChangeAmount}
          onChangeFormFactor={onChangeFormFactor}
          value={value}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>When did you take it?</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenDateTimePicker}
          style={[styles.dateTimeButton, dateTimeError && styles.dateTimeButtonError]}
        >
          <Text
            style={
              resolvedTimestampLabel
                ? styles.dateTimeValue
                : styles.dateTimePlaceholder
            }
          >
            {resolvedTimestampLabel || 'Select date & time'}
          </Text>
        </Pressable>
        {dateTimeError ? <Text style={styles.errorText}>{dateTimeError}</Text> : null}
      </View>

      <View style={styles.noteSection}>
        {!showNoteInput ? (
          <Pressable
            accessibilityRole="button"
            onPress={onToggleNote}
            style={styles.noteLink}
          >
            <Plus color={palette.accent} size={16} />
            <Text style={styles.noteLinkLabel}>Add a note</Text>
            <Text style={styles.noteOptionalLabel}>optional</Text>
          </Pressable>
        ) : (
          <View style={styles.noteInputWrap}>
            <Text style={styles.sectionLabel}>Note</Text>
            <TextInput
              multiline
              onChangeText={onChangeNote}
              placeholder="Anything worth remembering about this dose?"
              placeholderTextColor="#5F695C"
              style={styles.noteInput}
              textAlignVertical="top"
              value={note}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  container: {
    gap: 18,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    padding: 16,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  dateTimeButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  dateTimeButtonError: {
    borderColor: palette.danger,
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
  },
  dateTimeValue: {
    color: palette.text,
    fontSize: 16,
  },
  dateTimePlaceholder: {
    color: palette.textMuted,
    fontSize: 16,
  },
  noteSection: {
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: 14,
  },
  noteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteLinkLabel: {
    color: palette.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  noteOptionalLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  noteInputWrap: {
    gap: 8,
  },
  noteInput: {
    minHeight: 108,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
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
