import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { brandPalette } from '@tshots/design-system';

import { formFactorLabels, formFactors } from '@/components/dose-log/constants';
import type { HormoneFormFactor } from '@/lib/api/hormoneLogs';

type FormFactorPickerProps = {
  onClose: () => void;
  onSelect: (value: HormoneFormFactor) => void;
  value: HormoneFormFactor;
  visible: boolean;
};

export default function FormFactorPicker({
  onClose,
  onSelect,
  value,
  visible,
}: FormFactorPickerProps) {
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Form factor</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.closeLabel}>Close</Text>
            </Pressable>
          </View>
          <View style={styles.list}>
            {formFactors.map((factor) => {
              const selected = factor === value;
              return (
                <Pressable
                  key={factor}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onSelect(factor);
                    onClose();
                  }}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                >
                  <Text
                    style={[
                      styles.optionLabel,
                      selected && styles.optionLabelSelected,
                    ]}
                  >
                    {formFactorLabels[factor]}
                  </Text>
                  {selected ? (
                    <Check color={brandPalette.accent} size={18} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 20, 14, 0.38)',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: brandPalette.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    color: brandPalette.text,
    fontSize: 19,
    fontWeight: '800',
  },
  closeButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeLabel: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optionRowSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  optionLabel: {
    color: brandPalette.text,
    fontSize: 16,
    fontWeight: '600',
  },
  optionLabelSelected: {
    fontWeight: '700',
  },
});
