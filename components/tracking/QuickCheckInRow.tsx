import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Calendar } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

type QuickCheckInRowProps = {
  onDosePress: () => void;
  onVitalityPress: () => void;
};

export default function QuickCheckInRow({
  onDosePress,
  onVitalityPress,
}: QuickCheckInRowProps) {
  const { resolvedTheme } = useAppTheme();
  // Render-time sync: see the module binding at the end of the file.
  styles = themedStyles[resolvedTheme];
  return (
    <View style={styles.grid}>
      <View style={styles.card}>
        <View style={styles.iconRow}>
          <View style={[styles.iconWrap, styles.iconDosage]}>
            <Calendar color="#2E5530" size={20} />
          </View>
        </View>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log Dose"
            onPress={onDosePress}
            style={[styles.button, styles.buttonDosage]}
            testID="quick-check-in-dose"
          >
            <Text style={styles.buttonLabel}>Log Dose</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.iconRow}>
          <View style={[styles.iconWrap, styles.iconVitality]}>
            <Activity color="#5E9E5E" size={20} />
          </View>
        </View>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Get your V-Number™"
            onPress={onVitalityPress}
            style={[styles.button, styles.buttonVitality]}
            testID="quick-check-in-vitality"
          >
            <Text style={[styles.buttonLabel, styles.buttonLabelVitality]} numberOfLines={2}>
              Get your V-Number™
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  grid: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    // Icon (56) + button (42) + vertical padding. Was 164 to fit a card title;
    // without one, space-between would have left a gap in the middle.
    minHeight: 128,
    alignItems: 'stretch',
    justifyContent: 'space-between',
    shadowColor: '#0F140E',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  iconRow: {
    height: 56,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDosage: {
    backgroundColor: '#EEF3E6',
  },
  iconVitality: {
    backgroundColor: '#E7EED7',
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: '100%',
    minHeight: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  buttonDosage: {
    backgroundColor: '#3C6B3C',
  },
  buttonVitality: {
    backgroundColor: '#5E9E5E',
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
  },
  buttonLabelVitality: {
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private binding: the default export subscribes to the theme and syncs
// it at render time. The companion `palette` binding went away with the card
// titles — nothing outside createStyles' own parameter reads a palette now.
let styles = themedStyles.dark;
