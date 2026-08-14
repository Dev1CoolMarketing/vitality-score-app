import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { AtSign, RefreshCcw } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { resolveReturnTo } from '@/lib/returnTo';
import { MINIMUM_SIGNUP_AGE, isAtLeastMinimumAge } from '@tshots/shared/auth';
import { TRADEMARK_NAME } from '@/lib/branding';

type LoadingAction = 'profile' | 'username' | null;

const onboardingSteps = [
  {
    title: "What's your preferred name?",
    subtitle: 'This stays tied to your private customer profile.',
  },
  {
    title: 'Generate an anonymous username',
    subtitle: 'This public handle protects your preferred name inside the app.',
  },
  {
    title: 'Ready to get started?',
    subtitle: `Complete your first assessment to discover your ${TRADEMARK_NAME}.`,
  },
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { status, user, createCustomerProfile, regenerateCustomerUsername } = useAuth();
  const [stepIndex, setStepIndex] = useState(0);
  const [furthestStepIndex, setFurthestStepIndex] = useState(0);
  const [preferredName, setPreferredName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [generatedUsername, setGeneratedUsername] = useState('');
  const [hasCreatedProfile, setHasCreatedProfile] = useState(false);
  const [error, setError] = useState('');
  const [loadingAction, setLoadingAction] = useState<LoadingAction>(null);
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  // Birth year was already captured (and 18+ gated) at sign-up and stored in
  // Supabase user_metadata. Pre-fill it here so we don't ask twice, and lock the
  // field when the stored value is a valid adult year.
  const prefilledBirthYear = user?.customerProfile?.birthYear ?? user?.birthYear ?? null;
  const birthYearLocked =
    prefilledBirthYear != null && isAtLeastMinimumAge(prefilledBirthYear, currentYear);

  useEffect(() => {
    if (prefilledBirthYear != null) {
      setBirthYear((current) => (current ? current : String(prefilledBirthYear)));
    }
  }, [prefilledBirthYear]);

  useEffect(() => {
    if (!user?.customerProfile || hasCreatedProfile) return;
    setHasCreatedProfile(true);
    setPreferredName((current) => current || user.customerProfile?.name || '');
    setGeneratedUsername(user.customerProfile.username);
    setStepIndex(2);
    setFurthestStepIndex(2);
  }, [hasCreatedProfile, user?.customerProfile]);

  const safeReturnTo = useMemo(() => resolveReturnTo(params.returnTo), [params.returnTo]);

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

  if (status === 'authenticated' && user?.role === 'vendor' && !loadingAction) {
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
  const disabled = loadingAction !== null || !hasValidPreferredName || !birthYearValid || status !== 'authenticated';
  const handleSubmit = async () => {
    if (disabled) {
      return;
    }
    setLoadingAction('profile');
    setError('');
    try {
      const response = await createCustomerProfile({
        name: normalizedPreferredName,
        birthYear: parsedBirthYear,
      });
      setHasCreatedProfile(true);
      setGeneratedUsername(response.username);
      setStepIndex(1);
      setFurthestStepIndex((current) => Math.max(current, 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish onboarding right now.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRegenerateUsername = async () => {
    if (loadingAction || status !== 'authenticated') return;
    setLoadingAction('username');
    setError('');
    try {
      const response = await regenerateCustomerUsername();
      setGeneratedUsername(response.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate another username.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleContinueFromUsername = () => {
    setStepIndex(2);
    setFurthestStepIndex(2);
  };

  const handleStartAssessment = () => {
    router.replace({
      pathname: '/(tabs)/t-log',
      params: {
        logType: 'vitality',
        start: 'assessment',
        onboarding: 'first-assessment',
        returnTo: safeReturnTo,
      },
    });
  };

  const renderStepContent = () => {
    if (stepIndex === 1) {
      return (
        <>
          <View style={styles.usernameCard}>
            <View style={styles.usernameIconWrap}>
              <AtSign color="#3C6B3C" size={20} />
            </View>
            <View style={styles.usernameBody}>
              <Text style={styles.usernameLabel}>Anonymous username</Text>
              <Text style={styles.usernameValue}>@{generatedUsername}</Text>
              <Text style={styles.helperText}>
                Your preferred name stays private. You can regenerate this handle now or later.
              </Text>
            </View>
          </View>
          <Pressable
            disabled={loadingAction !== null}
            onPress={handleRegenerateUsername}
            style={styles.secondaryButton}
            testID="onboarding-regenerate-username"
          >
            {loadingAction === 'username' ? (
              <ActivityIndicator color="#3C6B3C" />
            ) : (
              <>
                <RefreshCcw color="#3C6B3C" size={16} />
                <Text style={styles.secondaryButtonLabel}>Generate a random one</Text>
              </>
            )}
          </Pressable>
          <Pressable
            disabled={!generatedUsername || loadingAction !== null}
            onPress={handleContinueFromUsername}
            style={styles.primaryButton}
            testID="onboarding-continue-username"
          >
            <Text style={styles.primaryButtonLabel}>Use this username</Text>
          </Pressable>
        </>
      );
    }

    if (stepIndex === 2) {
      return (
        <>
          <Text style={styles.helperText}>
            The assessment asks ten Vitality questions. It does not request testosterone or lab information.
          </Text>
          <Pressable
            onPress={handleStartAssessment}
            style={styles.primaryButton}
            testID="onboarding-start-first-assessment"
          >
            <Text style={styles.primaryButtonLabel}>Start assessment</Text>
          </Pressable>
        </>
      );
    }

    return (
      <>
        <View style={styles.fieldBlock}>
          <Text style={styles.promptLabel}>How do you want to be called (first name, nickname, etc.)?</Text>
          <TextInput
            style={[styles.input, !preferredName.trim() && styles.placeholderScript]}
            placeholder="John Doe"
            placeholderTextColor="#5F695C"
            autoCapitalize="words"
            value={preferredName}
            onChangeText={(value) => {
              setPreferredName(value.slice(0, 80));
              if (error) setError('');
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
              if (error) setError('');
            }}
            maxLength={4}
          />
          {!hasValidPreferredName && preferredName.length > 0 ? (
            <Text style={styles.validationError}>Enter at least 2 characters.</Text>
          ) : null}
          {birthYear.length > 0 && !birthYearInRange ? (
            <Text style={styles.validationError}>Enter a valid year between 1900 and {currentYear}.</Text>
          ) : null}
          {birthYearInRange && !birthYearValid ? (
            <Text style={styles.validationError}>You must be at least {MINIMUM_SIGNUP_AGE} years old.</Text>
          ) : null}
        </View>
        <Pressable
          disabled={disabled}
          onPress={handleSubmit}
          style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
          testID="onboarding-submit-preferred-name"
        >
          {loadingAction === 'profile' ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonLabel}>Continue</Text>}
        </Pressable>
      </>
    );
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
            <View style={styles.progressRow}>
              {onboardingSteps.map((step, index) => {
                const active = index === stepIndex;
                const unavailable = index > furthestStepIndex;
                return (
                  <Pressable
                    accessibilityLabel={`Go to onboarding step ${index + 1}: ${step.title}`}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: unavailable, selected: active }}
                    disabled={unavailable}
                    key={step.title}
                    onPress={() => {
                      setError('');
                      setStepIndex(index);
                    }}
                    style={[styles.progressPill, active && styles.progressPillActive]}
                    testID={`onboarding-step-${index + 1}`}
                  >
                    <Text style={[styles.progressPillLabel, active && styles.progressPillLabelActive]}>
                      {index + 1}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.stepTitle}>{onboardingSteps[stepIndex].title}</Text>
            <Text style={styles.stepSubtitle}>{onboardingSteps[stepIndex].subtitle}</Text>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {renderStepContent()}
          </View>
        </View>
      </ScrollView>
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
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  progressPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E9E4D8',
  },
  progressPillActive: {
    backgroundColor: '#3C6B3C',
  },
  progressPillLabel: {
    color: '#5F695C',
    fontWeight: '800',
  },
  progressPillLabelActive: {
    color: '#FFFFFF',
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F140E',
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 16,
    color: '#5F695C',
    textAlign: 'center',
  },
  usernameCard: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 18,
    backgroundColor: '#F7F3EA',
    padding: 16,
  },
  usernameIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#E4ECDD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  usernameBody: {
    flex: 1,
    gap: 4,
  },
  usernameLabel: {
    color: '#5F695C',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  usernameValue: {
    color: '#0F140E',
    fontSize: 22,
    fontWeight: '800',
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3C6B3C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonLabel: {
    color: '#3C6B3C',
    fontSize: 16,
    fontWeight: '700',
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
