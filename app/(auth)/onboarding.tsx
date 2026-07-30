import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import VitalityCategoryProgressBars from '@/components/vitality/VitalityCategoryProgressBars';
import { useAuth } from '@/hooks/useAuth';
import type { OnboardingVitalityScore } from '@/lib/api/customers';
import { resolveReturnTo } from '@/lib/returnTo';
import { summarizeVitalityCategoryScores } from '@/lib/vitality';
import { MINIMUM_SIGNUP_AGE, isAtLeastMinimumAge } from '@tshots/shared/auth';
import { TRADEMARK_NAME } from '@/lib/branding';

export default function OnboardingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { status, user, createCustomerProfile } = useAuth();
  const [preferredName, setPreferredName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [onboardingVitalityScore, setOnboardingVitalityScore] =
    useState<OnboardingVitalityScore | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  // Birth year was already captured (and 18+ gated) at sign-up and stored in
  // Supabase user_metadata. Pre-fill it here so we don't ask twice, and lock the
  // field when the stored value is a valid adult year.
  const prefilledBirthYear = user?.birthYear ?? null;
  const birthYearLocked =
    prefilledBirthYear != null && isAtLeastMinimumAge(prefilledBirthYear, currentYear);

  useEffect(() => {
    if (prefilledBirthYear != null) {
      setBirthYear((current) => (current ? current : String(prefilledBirthYear)));
    }
  }, [prefilledBirthYear]);

  const safeReturnTo = useMemo(() => resolveReturnTo(params.returnTo), [params.returnTo]);
  const onboardingCategorySummaries = useMemo(
    () =>
      onboardingVitalityScore
        ? summarizeVitalityCategoryScores(onboardingVitalityScore.scores)
        : [],
    [onboardingVitalityScore],
  );

  if (status === 'unauthenticated') {
    return (
      <Redirect
        href={{
          pathname: '/(auth)/login',
          params: { returnTo: safeReturnTo },
        }}
      />
    );
  }

  if (
    status === 'authenticated' &&
    (user?.customerProfile || user?.role === 'vendor') &&
    !loading &&
    !onboardingVitalityScore
  ) {
    return <Redirect href={safeReturnTo as any} />;
  }

  const normalizedPreferredName = preferredName.trim().replace(/\s+/g, ' ');
  const parsedBirthYear = Number(birthYear.trim());
  const birthYearInRange =
    birthYear.trim().length === 4 &&
    Number.isFinite(parsedBirthYear) &&
    parsedBirthYear >= 1900 &&
    parsedBirthYear <= currentYear;
  const birthYearValid =
    birthYearInRange && isAtLeastMinimumAge(parsedBirthYear, currentYear);
  const hasValidPreferredName = normalizedPreferredName.length >= 2;
  const disabled = loading || !hasValidPreferredName || !birthYearValid || status !== 'authenticated';
  const handleContinueToApp = () => {
    setOnboardingVitalityScore(null);
    router.replace(safeReturnTo as any);
  };

  const handleSubmit = async () => {
    if (disabled) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const scoreResult = await createCustomerProfile({
        name: normalizedPreferredName,
        birthYear: parsedBirthYear,
      });
      if (scoreResult) {
        setOnboardingVitalityScore(scoreResult);
        return;
      }
      router.replace(safeReturnTo as any);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish onboarding right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>Finish onboarding</Text>
            <Text style={styles.subtitle}>
              {status === 'loading'
                ? 'Checking your session…'
                : 'Set up your customer profile to continue.'}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.fieldBlock}>
              <Text style={styles.promptLabel}>How do you want to be called by (first name, nick name, etc)?</Text>
              <TextInput
                style={[styles.input, !preferredName.trim() && styles.placeholderScript]}
                placeholder="John Doe"
                placeholderTextColor="#5F695C"
                autoCapitalize="words"
                value={preferredName}
                onChangeText={(value) => {
                  setPreferredName(value.slice(0, 80));
                  if (error) {
                    setError('');
                  }
                }}
                maxLength={80}
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Birth year</Text>
              <TextInput
                style={styles.input}
                placeholder="1990"
                placeholderTextColor="#5F695C"
                keyboardType="number-pad"
                editable={!birthYearLocked}
                value={birthYear}
                onChangeText={(value) => {
                  setBirthYear(value.replace(/[^0-9]/g, '').slice(0, 4));
                  if (error) {
                    setError('');
                  }
                }}
                maxLength={4}
              />
              <Text style={styles.helperText}>
                We use this with your preferred name to complete your customer profile.
              </Text>
              {!hasValidPreferredName && preferredName.length > 0 ? (
                <Text style={styles.validationError}>Enter at least 2 characters for your preferred name.</Text>
              ) : null}
              {birthYear.length > 0 && !birthYearInRange ? (
                <Text style={styles.validationError}>
                  Enter a valid year between 1900 and {currentYear}.
                </Text>
              ) : null}
              {birthYearInRange && !birthYearValid ? (
                <Text style={styles.validationError}>
                  You must be at least {MINIMUM_SIGNUP_AGE} years old.
                </Text>
              ) : null}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              disabled={disabled}
              onPress={handleSubmit}
              style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonLabel}>Continue</Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <Modal
        visible={Boolean(onboardingVitalityScore)}
        transparent
        animationType="fade"
        onRequestClose={handleContinueToApp}
      >
        <View style={styles.modalOverlay}>
          <View
            style={styles.modalCard}
            testID="onboarding-vitality-modal"
          >
            <Text style={styles.modalKicker}>Linked to your new account</Text>
            <Text style={styles.modalTitle}>Your {TRADEMARK_NAME}™</Text>
            <Text style={styles.modalBody}>
              We found a pre-signup score tied to your email and attached it to this new account.
            </Text>
            {onboardingVitalityScore ? (
              <>
                <View
                  style={[
                    styles.scoreCard,
                    {
                      borderColor: onboardingVitalityScore.band.color,
                      backgroundColor: `${onboardingVitalityScore.band.color}12`,
                    },
                  ]}
                >
                  <Text style={styles.scoreLabel}>Imported score</Text>
                  <Text
                    style={[
                      styles.scoreValue,
                      { color: onboardingVitalityScore.band.color },
                    ]}
                  >
                    {onboardingVitalityScore.totalScore}/100
                  </Text>
                  <Text style={styles.scoreBandLabel}>
                    {onboardingVitalityScore.band.label}
                  </Text>
                  <Text style={styles.scoreBandRange}>
                    {onboardingVitalityScore.band.rangeLabel}
                  </Text>
                </View>

                <View style={styles.categoryReviewCard}>
                  <Text style={styles.categoryReviewTitle}>Category review</Text>
                  <VitalityCategoryProgressBars
                    categories={onboardingCategorySummaries}
                    testIDPrefix="onboarding-vitality-category"
                  />
                </View>

                <Text style={styles.helperText}>
                  Linked to {onboardingVitalityScore.email}. You can now continue into
                  the app with this score attached to your account.
                </Text>
              </>
            ) : null}
            <Pressable
              onPress={handleContinueToApp}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonLabel}>Continue to app</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F2EEE3',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  cardShell: {
    width: '100%',
    maxWidth: 420,
    gap: 20,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    fontSize: 16,
    letterSpacing: 3,
    textTransform: 'uppercase',
    fontWeight: '700',
    color: '#5F695C',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#3C6B3C',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#5F695C',
    textAlign: 'center',
  },
  card: {
    gap: 14,
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F140E',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  fieldBlock: {
    gap: 6,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  promptLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5F695C',
  },
  input: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C9C2B1',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F140E',
  },
  placeholderScript: {
    fontStyle: 'italic',
    fontWeight: '300',
  },
  helperText: {
    fontSize: 16,
    color: '#5F695C',
  },
  validationError: {
    fontSize: 16,
    color: '#8A3220',
  },
  errorText: {
    fontSize: 16,
    color: '#8A3220',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 20, 14, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    backgroundColor: '#fff',
    padding: 20,
    gap: 14,
    shadowColor: '#0F140E',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  modalKicker: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: '#5F695C',
    textAlign: 'center',
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#3C6B3C',
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 16,
    color: '#5F695C',
    textAlign: 'center',
  },
  scoreCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 6,
  },
  scoreLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  scoreValue: {
    fontSize: 42,
    fontWeight: '800',
    lineHeight: 48,
  },
  scoreBandLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F140E',
    textAlign: 'center',
  },
  scoreBandRange: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  categoryReviewCard: {
    gap: 12,
    borderRadius: 20,
    backgroundColor: '#F7F3EA',
    padding: 16,
  },
  categoryReviewTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  primaryButton: {
    borderRadius: 16,
    backgroundColor: '#3C6B3C',
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonLabel: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
});
