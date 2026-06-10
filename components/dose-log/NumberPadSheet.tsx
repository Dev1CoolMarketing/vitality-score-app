import { useEffect, useRef } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { brandPalette } from '@tshots/design-system';

type NumberPadSheetProps = {
  errorMessage?: string;
  hint: string;
  onCancel: () => void;
  onChangeText: (value: string) => void;
  onSave: () => void;
  title: string;
  value: string;
  visible: boolean;
};

export default function NumberPadSheet({
  errorMessage,
  hint,
  onCancel,
  onChangeText,
  onSave,
  title,
  value,
  visible,
}: NumberPadSheetProps) {
  const inputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    if (!visible) return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [visible]);

  return (
    <Modal
      animationType="slide"
      onRequestClose={onCancel}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onCancel} />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={styles.closeButton}
            >
              <Text style={styles.closeLabel}>Cancel</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>{hint}</Text>
          <TextInput
            ref={inputRef}
            accessibilityLabel={title}
            keyboardType="decimal-pad"
            onChangeText={onChangeText}
            placeholder="0"
            placeholderTextColor="#5F695C"
            selectTextOnFocus
            style={[styles.input, errorMessage && styles.inputError]}
            value={value}
          />
          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={onSave}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryLabel}>Save amount</Text>
          </Pressable>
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
  hint: {
    color: brandPalette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 18,
    paddingVertical: 16,
    color: brandPalette.text,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  inputError: {
    borderColor: brandPalette.danger,
    backgroundColor: '#F4E7E1',
  },
  errorText: {
    color: brandPalette.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brandPalette.primary,
  },
  primaryLabel: {
    color: brandPalette.surface,
    fontSize: 16,
    fontWeight: '700',
  },
});
