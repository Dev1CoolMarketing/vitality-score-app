import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { TRADEMARK_NAME } from '@/lib/branding';
import type { AppPalette } from '@/lib/theme/appTheme';

/**
 * Persistent (never dismissible) disclaimer required on the screens that come closest to
 * looking like clinical interpretation.
 *
 * Apple App Review Guideline 1.4.1 asks health apps to "remind users to check with a doctor
 * in addition to using the app and before making medical decisions." Google Play's Health
 * Content and Services policy requires the "not a medical device" wording. Dismissible
 * banners don't satisfy either, so this has no close affordance by design.
 */
export type MedicalDisclaimerVariant = 'records' | 'trends';

const copy: Record<MedicalDisclaimerVariant, string> = {
  records: `For your records only. ${TRADEMARK_NAME} is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. Values you enter are not reviewed by a clinician. Discuss your results with a qualified healthcare professional before making any decision about your treatment.`,
  trends:
    'Trends show patterns in the data you entered. They are descriptive only — they do not establish cause and effect, and they are not medical advice or a diagnosis. Talk to a qualified healthcare professional before changing your medication, dose, or treatment.',
};

type MedicalDisclaimerProps = {
  variant: MedicalDisclaimerVariant;
};

export default function MedicalDisclaimer({ variant }: MedicalDisclaimerProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{copy[variant]}</Text>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      borderTopWidth: 1,
      borderTopColor: palette.border,
      paddingTop: 12,
    },
    text: {
      color: palette.textMuted,
      fontSize: 12,
      lineHeight: 17,
    },
  });
