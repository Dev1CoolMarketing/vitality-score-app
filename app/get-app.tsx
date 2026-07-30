import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowRight, CheckCircle2 } from 'lucide-react-native';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { resolveTshotsWebsiteUrl, TSHOTS_APP_STORE_URL } from '@/lib/config';
import { TRADEMARK_NAME, VITALITY_WORD_LC } from '@/lib/branding';

const checklist = [
  `Your ${TRADEMARK_NAME} was already saved when you submitted the quiz.`,
  `Use the same email in ${TRADEMARK_NAME} and that score can attach during onboarding.`,
  'The iPhone app is the primary next step for now, with web still available.',
] as const;

async function openExternalUrl(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(url);
    }
  }
}

export default function GetAppScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 940;
  const websiteUrl = resolveTshotsWebsiteUrl();

  const handleOpenAppStore = async () => {
    await openExternalUrl(TSHOTS_APP_STORE_URL);
  };

  const handleContinue = async () => {
    if (Platform.OS === 'web') {
      await openExternalUrl(websiteUrl);
      return;
    }

    router.replace('/(tabs)');
  };

  return (
    <View style={styles.page}>
      <LinearGradient
        colors={['#F2EEE3', '#E9E3D3', '#EEF3E6']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.shell, isCompact && styles.shellCompact]}>
          <View style={styles.copyColumn}>
            <Text style={styles.eyebrow}>{TRADEMARK_NAME} follow-up</Text>
            <Text style={styles.title}>Take the next step inside the {TRADEMARK_NAME} app.</Text>
            <Text style={styles.subtitle}>
              We already have your pre-signup score. Download the iPhone app, finish onboarding
              with the same email address, and {TRADEMARK_NAME} can link that score back to your account.
            </Text>

            <View style={styles.checklist}>
              {checklist.map((item) => (
                <View key={item} style={styles.checklistRow}>
                  <CheckCircle2 color="#447744" size={18} />
                  <Text style={styles.checklistText}>{item}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.actionRow, isCompact && styles.actionRowCompact]}>
              <Pressable onPress={handleOpenAppStore} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Get the iPhone app</Text>
                <ArrowRight color="#fff" size={18} />
              </Pressable>
              <Pressable onPress={handleContinue} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>
                  {Platform.OS === 'web' ? 'Continue on the web' : `Open ${TRADEMARK_NAME}`}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.note}>
              If you already installed {TRADEMARK_NAME}, open it and continue onboarding with the same
              email you used for the quiz.
            </Text>
          </View>

          <View style={styles.visualColumn}>
            <View style={styles.deviceFrame}>
              <View style={styles.deviceNotch} />
              <LinearGradient
                colors={['#0F140E', '#447744', '#7CC07C']}
                end={{ x: 1, y: 1 }}
                start={{ x: 0, y: 0 }}
                style={styles.deviceScreen}
              >
                <Text style={styles.deviceKicker}>{TRADEMARK_NAME.toUpperCase()}</Text>
                <View style={styles.deviceScoreCard}>
                  <Text style={styles.deviceScoreLabel}>Imported {VITALITY_WORD_LC} score</Text>
                  <Text style={styles.deviceScoreValue}>84</Text>
                  <Text style={styles.deviceScoreBody}>Saved and ready to connect during onboarding.</Text>
                </View>
                <View style={styles.devicePillRow}>
                  <View style={styles.devicePill}>
                    <Text style={styles.devicePillText}>Track</Text>
                  </View>
                  <View style={styles.devicePill}>
                    <Text style={styles.devicePillText}>Clinics</Text>
                  </View>
                  <View style={styles.devicePill}>
                    <Text style={styles.devicePillText}>Logs</Text>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F2EEE3',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  shell: {
    width: '100%',
    maxWidth: 1120,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(15, 20, 14, 0.08)',
    backgroundColor: 'rgba(255,255,255,0.94)',
    shadowColor: '#0F140E',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
    padding: 32,
    flexDirection: 'row',
    gap: 28,
  },
  shellCompact: {
    flexDirection: 'column',
  },
  copyColumn: {
    flex: 1.1,
    gap: 20,
  },
  visualColumn: {
    flex: 0.9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 13,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
    color: '#5F695C',
    fontWeight: '700',
  },
  title: {
    fontSize: 42,
    lineHeight: 46,
    color: '#0F140E',
    fontWeight: '800',
    maxWidth: 520,
  },
  subtitle: {
    fontSize: 18,
    lineHeight: 29,
    color: '#5F695C',
    maxWidth: 620,
  },
  checklist: {
    gap: 12,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  checklistText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: '#0F140E',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  actionRowCompact: {
    alignItems: 'stretch',
  },
  primaryButton: {
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: '#0F140E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(15, 20, 14, 0.12)',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#0F140E',
    fontSize: 16,
    fontWeight: '700',
  },
  note: {
    fontSize: 14,
    lineHeight: 22,
    color: '#5F695C',
    maxWidth: 620,
  },
  deviceFrame: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 34,
    backgroundColor: '#0F140E',
    padding: 12,
    shadowColor: '#0F140E',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  deviceNotch: {
    alignSelf: 'center',
    width: 110,
    height: 18,
    borderRadius: 999,
    backgroundColor: '#0F140E',
    marginBottom: 10,
  },
  deviceScreen: {
    borderRadius: 26,
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 18,
    minHeight: 520,
  },
  deviceKicker: {
    color: '#E7EED7',
    fontSize: 12,
    letterSpacing: 2.6,
    fontWeight: '700',
  },
  deviceScoreCard: {
    marginTop: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 20,
    gap: 8,
  },
  deviceScoreLabel: {
    color: '#EEF3E6',
    fontSize: 13,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  deviceScoreValue: {
    color: '#ffffff',
    fontSize: 72,
    lineHeight: 74,
    fontWeight: '800',
  },
  deviceScoreBody: {
    color: '#E9E3D3',
    fontSize: 15,
    lineHeight: 22,
  },
  devicePillRow: {
    marginTop: 'auto',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  devicePill: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  devicePillText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
