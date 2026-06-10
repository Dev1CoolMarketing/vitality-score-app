import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Calendar } from 'lucide-react-native';

type QuickCheckInRowProps = {
  onDosePress: () => void;
  onVitalityPress: () => void;
};

export default function QuickCheckInRow({
  onDosePress,
  onVitalityPress,
}: QuickCheckInRowProps) {
  return (
    <View style={styles.grid}>
      <View style={styles.card}>
        <View style={styles.iconRow}>
          <View style={[styles.iconWrap, styles.iconDosage]}>
            <Calendar color="#2E5530" size={20} />
          </View>
        </View>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{'Dose\nCheck-In'}</Text>
        </View>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dose Check-In"
            onPress={onDosePress}
            style={[styles.button, styles.buttonDosage]}
            testID="quick-check-in-dose"
          >
            <Text style={styles.buttonLabel}>Check in</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.iconRow}>
          <View style={[styles.iconWrap, styles.iconVitality]}>
            <Activity color="#5E9E5E" size={20} />
          </View>
        </View>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{'Vitality Score™\nCheck-In'}</Text>
        </View>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Vitality Score™ Check-In"
            onPress={onVitalityPress}
            style={[styles.button, styles.buttonVitality]}
            testID="quick-check-in-vitality"
          >
            <Text style={styles.buttonLabel}>Check in</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    minHeight: 164,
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
  titleRow: {
    minHeight: 52,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#0F140E',
    fontWeight: '700',
    fontSize: 16,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: '100%',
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
});
