import { ShieldAlert, X } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { TRADEMARK_NAME } from '@/lib/branding';
import type { AppPalette } from '@/lib/theme/appTheme';

type Props = {
  onCancel: () => void;
  onDownloadImage: () => void;
  onDownloadPdf: () => void;
  onEmail: () => void;
  visible: boolean;
};

export default function VitalityShareConsentModal({
  onCancel,
  onDownloadImage,
  onDownloadPdf,
  onEmail,
  visible,
}: Props) {
  const { palette } = useAppTheme();
  const styles = createStyles(palette);

  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={visible}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Close sharing disclaimer" onPress={onCancel} style={styles.backdrop} />
        <View accessibilityViewIsModal style={styles.card} testID="vitality-share-consent-modal">
          <View style={styles.headerRow}>
            <View style={styles.iconBadge}>
              <ShieldAlert color={palette.accent} size={22} strokeWidth={2.3} />
            </View>
            <Pressable
              accessibilityLabel="Close sharing disclaimer"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onCancel}
              style={styles.closeButton}
            >
              <X color={palette.textMuted} size={19} strokeWidth={2.4} />
            </Pressable>
          </View>

          <Text style={styles.title}>Before you email your report</Text>
          <Text style={styles.body}>
            This report may contain sensitive personal health information. While we attempt to
            send email securely, it may not remain encrypted in transit, and it could be
            intercepted or viewed by someone else. Once it arrives, anyone with access to the
            recipient’s email account or device can read it.
          </Text>
          <Text style={styles.body}>
            By continuing, you confirm that you chose and verified the recipient, authorize this
            disclosure, and accept these risks, including interception, storage, forwarding, or
            access by others.
          </Text>
          <Text style={styles.body}>
            You are responsible for your decision to share and for the recipient you select.
            {` ${TRADEMARK_NAME} cannot control or protect the report after it is exported. `}
            This report is informational and is not medical advice.
          </Text>
          <Text style={styles.choiceLabel}>Choose how you want to keep or send it:</Text>

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onEmail} style={styles.confirmButton} testID="vitality-share-email">
              <Text style={styles.confirmLabel}>Email report</Text>
            </Pressable>
            <View style={styles.downloadRow}>
              <Pressable accessibilityRole="button" onPress={onDownloadImage} style={styles.downloadButton} testID="vitality-share-download-image">
                <Text style={styles.downloadLabel}>Save image</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onDownloadPdf} style={styles.downloadButton} testID="vitality-share-download-pdf">
                <Text style={styles.downloadLabel}>Save PDF</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelButton}>
              <Text style={styles.cancelLabel}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: AppPalette) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(2, 6, 12, 0.72)' },
  card: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 28, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBadge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.selectionTint },
  closeButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surfaceInset },
  title: { color: palette.text, fontSize: 22, fontWeight: '900' },
  body: { color: palette.textMuted, fontSize: 15, lineHeight: 22 },
  choiceLabel: { color: palette.text, fontSize: 15, fontWeight: '800', paddingTop: 2 },
  actions: { gap: 10, paddingTop: 6 },
  confirmButton: { minHeight: 50, paddingHorizontal: 16, borderRadius: 999, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  confirmLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  downloadRow: { flexDirection: 'row', gap: 10 },
  downloadButton: { flex: 1, minHeight: 48, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.selectionTint, alignItems: 'center', justifyContent: 'center' },
  downloadLabel: { color: palette.accent, fontSize: 15, fontWeight: '800' },
  cancelButton: { minHeight: 50, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', width: '100%' },
  cancelLabel: { color: palette.text, fontSize: 15, fontWeight: '700' },
});
