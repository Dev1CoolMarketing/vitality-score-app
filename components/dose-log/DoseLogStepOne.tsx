import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';

import { brandPalette } from '@tshots/design-system';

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
            <Plus color={brandPalette.accent} size={16} />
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

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    padding: 16,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  dateTimeButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  dateTimeButtonError: {
    borderColor: brandPalette.danger,
    backgroundColor: '#F4E7E1',
  },
  dateTimeValue: {
    color: brandPalette.text,
    fontSize: 16,
  },
  dateTimePlaceholder: {
    color: '#5F695C',
    fontSize: 16,
  },
  noteSection: {
    borderTopWidth: 1,
    borderTopColor: brandPalette.border,
    paddingTop: 14,
  },
  noteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteLinkLabel: {
    color: brandPalette.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  noteOptionalLabel: {
    color: brandPalette.textMuted,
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
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: brandPalette.text,
    fontSize: 15,
    lineHeight: 22,
  },
  errorText: {
    color: brandPalette.danger,
    fontSize: 14,
    lineHeight: 20,
  },
});
