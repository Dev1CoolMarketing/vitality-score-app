import { useEffect, useRef } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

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
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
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

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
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
    backgroundColor: palette.surface,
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
    fontSize: 19,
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
    fontSize: 15,
    fontWeight: '700',
  },
  hint: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 18,
    paddingVertical: 16,
    color: palette.text,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  inputError: {
    borderColor: palette.danger,
    backgroundColor: '#FFF1F2',
  },
  errorText: {
    color: palette.dangerText,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.primary,
  },
  primaryLabel: {
    color: palette.surface,
    fontSize: 16,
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
