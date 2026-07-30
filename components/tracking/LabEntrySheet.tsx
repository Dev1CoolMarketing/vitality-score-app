import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DatePicker from 'react-native-ui-datepicker';
import dayjs from 'dayjs';
import { ChevronDown } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import {
  getReferenceSuggestion,
  getUnitsForHormoneTestType,
  hormoneDefinitions,
  type HormoneReadingKey,
  type HormoneTestType,
  type HormoneUnit,
} from '@/lib/hormoneReadings';

export type LabEntryValues = {
  dateTaken: string;
  hormone: HormoneReadingKey;
  labName?: string;
  notes?: string;
  referenceRangeHigh?: number;
  referenceRangeLow?: number;
  testType: HormoneTestType;
  unit: HormoneUnit;
  value: number;
};

export type LastReadingSummary = {
  dateTaken: string;
  testType: string;
  unit: string;
  value: number;
};

type LabEntrySheetProps = {
  birthYear?: number | null;
  enabledHormones: HormoneReadingKey[];
  initialHormone?: HormoneReadingKey;
  lastReadings: Partial<Record<HormoneReadingKey, LastReadingSummary>>;
  onClose: () => void;
  onSave: (values: LabEntryValues) => void | Promise<void>;
  saving?: boolean;
  visible: boolean;
};

const pad2 = (value: number) => String(value).padStart(2, '0');

const buildToday = () => {
  const now = dayjs();
  return `${now.year()}-${pad2(now.month() + 1)}-${pad2(now.date())}`;
};

export default function LabEntrySheet({
  birthYear,
  enabledHormones,
  initialHormone,
  lastReadings,
  onClose,
  onSave,
  saving = false,
  visible,
}: LabEntrySheetProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const fallbackHormone = initialHormone ?? enabledHormones[0] ?? 'testosterone';
  const [hormone, setHormone] = useState<HormoneReadingKey>(fallbackHormone);
  const [dateTaken, setDateTaken] = useState(buildToday);
  const [testType, setTestType] = useState<HormoneTestType>(
    hormoneDefinitions[fallbackHormone].defaultTestType,
  );
  const [unit, setUnit] = useState<HormoneUnit>(
    hormoneDefinitions[fallbackHormone].defaultUnit,
  );
  const [value, setValue] = useState('');
  const [rangeOpen, setRangeOpen] = useState(false);
  const [labNameOpen, setLabNameOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [referenceRangeLow, setReferenceRangeLow] = useState('');
  const [referenceRangeHigh, setReferenceRangeHigh] = useState('');
  const [labName, setLabName] = useState('');
  const [notes, setNotes] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [testTypeOpen, setTestTypeOpen] = useState(false);
  const [unitOpen, setUnitOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const nextHormone = initialHormone ?? enabledHormones[0] ?? 'testosterone';
    setHormone(nextHormone);
    setDateTaken(buildToday());
    setTestType(hormoneDefinitions[nextHormone].defaultTestType);
    setUnit(hormoneDefinitions[nextHormone].defaultUnit);
    setValue('');
    setRangeOpen(false);
    setLabNameOpen(false);
    setNotesOpen(false);
    setReferenceRangeLow('');
    setReferenceRangeHigh('');
    setLabName('');
    setNotes('');
  }, [enabledHormones, initialHormone, visible]);

  useEffect(() => {
    const nextUnit = getUnitsForHormoneTestType(hormone, testType)[0];
    setUnit(nextUnit);
  }, [hormone, testType]);

  const age = useMemo(() => {
    if (!birthYear) return null;
    return dayjs().year() - birthYear;
  }, [birthYear]);

  const lastReading = lastReadings[hormone];
  const suggestion = useMemo(
    () => getReferenceSuggestion({ age, hormone, testType }),
    [age, hormone, testType],
  );

  return (
    <>
      <Modal
        animationType="slide"
        onRequestClose={onClose}
        transparent
        visible={visible}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={onClose} />
          <View accessibilityViewIsModal style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>Lab entry</Text>
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={styles.closeButton}
              >
                <Text style={styles.closeLabel}>Close</Text>
              </Pressable>
            </View>

            {enabledHormones.length > 1 ? (
              <View style={styles.hormoneRow}>
                {enabledHormones.map((option) => {
                  const selected = option === hormone;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      key={option}
                      onPress={() => {
                        setHormone(option);
                        setTestType(hormoneDefinitions[option].defaultTestType);
                      }}
                      style={[
                        styles.hormoneChip,
                        selected && styles.hormoneChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.hormoneChipLabel,
                          selected && styles.hormoneChipLabelSelected,
                        ]}
                      >
                        {hormoneDefinitions[option].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {lastReading ? (
              <View style={styles.anchorCard}>
                <Text style={styles.anchorEyebrow}>Last reading</Text>
                <Text style={styles.anchorValue}>
                  {lastReading.value} {lastReading.unit}
                </Text>
                <Text style={styles.anchorBody}>
                  {lastReading.testType} · {dayjs(lastReading.dateTaken).format('MMM D, YYYY')}
                </Text>
              </View>
            ) : null}

            <View style={styles.fieldStack}>
              <Text style={styles.fieldLabel}>Date drawn</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDatePickerOpen(true)}
                style={styles.fieldButton}
              >
                <Text style={styles.fieldButtonLabel}>
                  {dayjs(dateTaken).format('MMM D, YYYY')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.fieldStack}>
              <Text style={styles.fieldLabel}>Test type</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTestTypeOpen(true)}
                style={styles.fieldButton}
              >
                <Text style={styles.fieldButtonLabel}>{testType}</Text>
                <ChevronDown color="#5F695C" size={16} />
              </Pressable>
            </View>

            <View style={styles.valueRow}>
              <View style={[styles.fieldStack, styles.valueField]}>
                <Text style={styles.fieldLabel}>Value</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  onChangeText={setValue}
                  placeholder="650"
                  placeholderTextColor="#5F695C"
                  style={styles.textInput}
                  value={value}
                />
              </View>
              <View style={styles.unitField}>
                <Text style={styles.fieldLabel}>Unit</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setUnitOpen(true)}
                  style={styles.fieldButton}
                >
                  <Text style={styles.fieldButtonLabel}>{unit}</Text>
                  <ChevronDown color="#5F695C" size={16} />
                </Pressable>
              </View>
            </View>

            <View style={styles.optionalGroup}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRangeOpen((current) => !current)}
                style={styles.optionalToggle}
                testID="lab-entry-toggle-range"
              >
                <Text style={styles.optionalToggleLabel}>+ Reference range</Text>
              </Pressable>
              {rangeOpen ? (
                <View style={styles.optionalContent}>
                  {suggestion ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${suggestion.sourceLabel}. Tap to use suggested range.`}
                      onPress={() => {
                        setReferenceRangeLow(String(suggestion.low));
                        setReferenceRangeHigh(String(suggestion.high));
                      }}
                      style={styles.suggestionBanner}
                      testID="lab-entry-range-suggestion"
                    >
                      <Text style={styles.suggestionLabel}>
                        Suggested: {suggestion.low}–{suggestion.high} {suggestion.unit} — tap to use
                      </Text>
                    </Pressable>
                  ) : null}
                  <View style={styles.valueRow}>
                    <View style={[styles.fieldStack, styles.valueField]}>
                      <Text style={styles.fieldLabel}>Low</Text>
                      <TextInput
                        keyboardType="decimal-pad"
                        onChangeText={setReferenceRangeLow}
                        placeholder="240"
                        placeholderTextColor="#5F695C"
                        style={styles.textInput}
                        value={referenceRangeLow}
                      />
                    </View>
                    <View style={[styles.fieldStack, styles.valueField]}>
                      <Text style={styles.fieldLabel}>High</Text>
                      <TextInput
                        keyboardType="decimal-pad"
                        onChangeText={setReferenceRangeHigh}
                        placeholder="950"
                        placeholderTextColor="#5F695C"
                        style={styles.textInput}
                        value={referenceRangeHigh}
                      />
                    </View>
                  </View>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => setLabNameOpen((current) => !current)}
                style={styles.optionalToggle}
              >
                <Text style={styles.optionalToggleLabel}>+ Lab name</Text>
              </Pressable>
              {labNameOpen ? (
                <TextInput
                  onChangeText={setLabName}
                  placeholder="Quest Diagnostics"
                  placeholderTextColor="#5F695C"
                  style={styles.textInput}
                  value={labName}
                />
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => setNotesOpen((current) => !current)}
                style={styles.optionalToggle}
              >
                <Text style={styles.optionalToggleLabel}>+ Notes</Text>
              </Pressable>
              {notesOpen ? (
                <TextInput
                  multiline
                  onChangeText={setNotes}
                  placeholder="Anything worth remembering about this draw?"
                  placeholderTextColor="#5F695C"
                  style={[styles.textInput, styles.notesInput]}
                  textAlignVertical="top"
                  value={notes}
                />
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={saving || !value.trim()}
              onPress={() =>
                onSave({
                  hormone,
                  dateTaken,
                  testType,
                  unit,
                  value: Number(value),
                  referenceRangeLow: referenceRangeLow.trim()
                    ? Number(referenceRangeLow)
                    : undefined,
                  referenceRangeHigh: referenceRangeHigh.trim()
                    ? Number(referenceRangeHigh)
                    : undefined,
                  labName: labName.trim() || undefined,
                  notes: notes.trim() || undefined,
                })
              }
              style={[styles.saveButton, (saving || !value.trim()) && styles.saveButtonDisabled]}
              testID="lab-entry-save"
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonLabel}>Save</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setDatePickerOpen(false)}
        transparent
        visible={datePickerOpen}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setDatePickerOpen(false)}
          />
          <View accessibilityViewIsModal style={[styles.sheet, styles.pickerSheet]}>
            <View style={styles.handle} />
            <Text style={styles.title}>Date drawn</Text>
            <View style={styles.datePickerCard}>
              <DatePicker
                date={dayjs(dateTaken).toDate()}
                mode="single"
                onChange={({ date }) => {
                  const nextDate = Array.isArray(date) ? date[0] : date;
                  if (!nextDate) return;
                  setDateTaken(dayjs(nextDate).format('YYYY-MM-DD'));
                }}
                styles={datePickerStyles}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setDatePickerOpen(false)}
              style={styles.saveButton}
            >
              <Text style={styles.saveButtonLabel}>Use this date</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setTestTypeOpen(false)}
        transparent
        visible={testTypeOpen}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setTestTypeOpen(false)}
          />
          <View accessibilityViewIsModal style={[styles.sheet, styles.optionSheet]}>
            <View style={styles.handle} />
            <Text style={styles.title}>Test type</Text>
            {hormoneDefinitions[hormone].testTypes.map((option) => {
              const selected = option === testType;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={option}
                  onPress={() => {
                    setTestType(option);
                    setTestTypeOpen(false);
                  }}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                >
                  <Text
                    style={[
                      styles.optionLabel,
                      selected && styles.optionLabelSelected,
                    ]}
                  >
                    {option}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setUnitOpen(false)}
        transparent
        visible={unitOpen}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setUnitOpen(false)}
          />
          <View accessibilityViewIsModal style={[styles.sheet, styles.optionSheet]}>
            <View style={styles.handle} />
            <Text style={styles.title}>Unit</Text>
            {getUnitsForHormoneTestType(hormone, testType).map((option) => {
              const selected = option === unit;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={option}
                  onPress={() => {
                    setUnit(option);
                    setUnitOpen(false);
                  }}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                >
                  <Text
                    style={[
                      styles.optionLabel,
                      selected && styles.optionLabelSelected,
                    ]}
                  >
                    {option}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}

const datePickerStyles = {
  month_selector_label: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#0F140E',
  },
  year_selector_label: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#0F140E',
  },
  selected: {
    backgroundColor: lightPalette.accent,
    borderRadius: 10,
  },
  selected_label: {
    color: '#fff',
    fontWeight: '700' as const,
  },
  today: {
    borderWidth: 1,
    borderColor: lightPalette.accent,
    borderRadius: 10,
  },
  today_label: {
    color: lightPalette.accent,
    fontWeight: '700' as const,
  },
};

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 20, 14, 0.38)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: palette.surface,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  pickerSheet: {
    maxHeight: '76%',
  },
  optionSheet: {
    paddingBottom: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: palette.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  closeButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeLabel: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  hormoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  hormoneChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hormoneChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  hormoneChipLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  hormoneChipLabelSelected: {
    color: '#2E5530',
  },
  anchorCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
    padding: 14,
    gap: 4,
  },
  anchorEyebrow: {
    color: '#2E5530',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  anchorValue: {
    // Fixed dark text: anchorCard keeps its light-blue background in both themes.
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '800',
  },
  anchorBody: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  fieldStack: {
    gap: 8,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  fieldButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldButtonLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  valueRow: {
    flexDirection: 'row',
    gap: 10,
  },
  valueField: {
    flex: 1,
  },
  unitField: {
    width: 110,
    gap: 8,
  },
  textInput: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  notesInput: {
    minHeight: 100,
  },
  optionalGroup: {
    gap: 10,
  },
  optionalToggle: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  optionalToggleLabel: {
    color: palette.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  optionalContent: {
    gap: 10,
  },
  suggestionBanner: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  suggestionLabel: {
    color: '#2E5530',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: palette.accent,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  datePickerCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 10,
  },
  optionRow: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  optionRowSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  optionLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  optionLabelSelected: {
    color: '#2E5530',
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
