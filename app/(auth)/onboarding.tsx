import { useMemo, useState } from 'react';
import {
  AccessibilityInfo,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { AtSign, RefreshCcw } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { ApiError, toUserFacingError } from '@/lib/api/client';
import { resolveReturnTo } from '@/lib/returnTo';
import {
  MAX_NICKNAME_LENGTH,
  composeUsername,
  generateHandleSuffix,
  isValidNickname,
  toNicknameSlug,
} from '@/lib/username';
import { MINIMUM_SIGNUP_AGE, isAtLeastMinimumAge } from '@tshots/shared/auth';
import { TRADEMARK_NAME } from '@/lib/branding';

const MAX_USERNAME_CREATE_ATTEMPTS = 3;
const NICKNAME_ADJECTIVES = ['bold', 'calm', 'clever', 'focused', 'quiet', 'steady', 'swift'];
const NICKNAME_NOUNS = ['bear', 'falcon', 'fox', 'hawk', 'lion', 'otter', 'wolf'];

function generateNickname(): string {
  const adjective =
    NICKNAME_ADJECTIVES[Math.floor(Math.random() * NICKNAME_ADJECTIVES.length)];
  const noun = NICKNAME_NOUNS[Math.floor(Math.random() * NICKNAME_NOUNS.length)];
  return `${adjective}_${noun}`;
}

function generateDifferentSuffix(currentSuffix: string): string {
  const generated = generateHandleSuffix();
  if (generated !== currentSuffix) {
    return generated;
  }
  return ((Number(currentSuffix) + 1) % 100000).toString().padStart(5, '0');
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ returnTo?: string; preview?: string }>();
  const { status, user, createCustomerProfile } = useAuth();
  const [nickname, setNickname] = useState('');
  const [handleSuffix, setHandleSuffix] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const safeReturnTo = useMemo(() => resolveReturnTo(params.returnTo), [params.returnTo]);
  // Dev-only rehearsal of the real first run. The handle form is normally
  // unreachable once a profile exists, so this forces it and then continues
  // into the first assessment exactly as a new account would — except that an
  // account which already has a profile keeps it (see handleStartAssessment).
  const previewMode = __DEV__ && params.preview === '1';
  const existingProfile = previewMode ? null : (user?.customerProfile ?? null);

  const nicknameSlug = toNicknameSlug(nickname);
  const hasValidNickname = isValidNickname(nickname);
  const previewUsername =
    hasValidNickname && nicknameSlug && handleSuffix
      ? composeUsername(nickname, handleSuffix)
      : '';

  // Age was already verified at sign-up. Only fall back to asking when that
  // value is missing or no longer passes the gate — the profile API requires a
  // birth year, so without one the user could never finish onboarding.
  const signupBirthYear = user?.birthYear ?? null;
  const signupBirthYearUsable =
    signupBirthYear != null && isAtLeastMinimumAge(signupBirthYear, currentYear);
  const parsedBirthYear = Number(birthYear.trim());
  const birthYearInRange =
    birthYear.trim().length === 4 &&
    Number.isFinite(parsedBirthYear) &&
    parsedBirthYear >= 1900 &&
    parsedBirthYear <= currentYear;
  const manualBirthYearValid =
    birthYearInRange && isAtLeastMinimumAge(parsedBirthYear, currentYear);
  const resolvedBirthYear = signupBirthYearUsable
    ? signupBirthYear
    : manualBirthYearValid
      ? parsedBirthYear
      : null;

  const canSubmit = hasValidNickname && resolvedBirthYear !== null && !submitting;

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

  if (status === 'authenticated' && user?.role === 'vendor' && !submitting) {
    return <Redirect href={safeReturnTo as any} />;
  }

  const goToFirstAssessment = () => {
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

  const handleRegenerate = () => {
    if (submitting) {
      return;
    }
    const generated = generateNickname();
    setNickname(generated);
    setHandleSuffix(generateDifferentSuffix(handleSuffix));
    setError('');
    // The field changes under the user's focus; say what it changed to.
    AccessibilityInfo.announceForAccessibility(`Nickname set to ${generated}`);
  };

  const handleStartAssessment = async () => {
    // Rehearsing on an account that already onboarded: the profile endpoint
    // upserts, so creating here would overwrite a real username. Skip straight
    // to the assessment instead.
    if (previewMode && user?.customerProfile) {
      goToFirstAssessment();
      return;
    }
    if (existingProfile) {
      goToFirstAssessment();
      return;
    }
    if (!canSubmit || status !== 'authenticated' || resolvedBirthYear === null) {
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let candidateSuffix = handleSuffix || generateHandleSuffix();

      for (let attempt = 0; attempt < MAX_USERNAME_CREATE_ATTEMPTS; attempt += 1) {
        try {
          await createCustomerProfile({
            name: nickname.trim(),
            birthYear: resolvedBirthYear,
            username: composeUsername(nickname, candidateSuffix),
          });
          break;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unable to finish onboarding right now.';
          const canRetryUsername =
            (err instanceof ApiError && err.status === 409) || /already in use/i.test(message);

          if (!canRetryUsername || attempt >= MAX_USERNAME_CREATE_ATTEMPTS - 1) {
            throw err;
          }

          candidateSuffix = generateDifferentSuffix(candidateSuffix);
          setHandleSuffix(candidateSuffix);
        }
      }
      goToFirstAssessment();
    } catch (err) {
      const message = toUserFacingError(err, 'Unable to finish onboarding right now.');
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setSubmitting(false);
    }
  };

  // iOS: the ScrollView insets itself and scrolls the focused field above the keyboard.
  // Android (edge-to-edge) ignores adjustResize, so pad instead; the offset covers the root
  // SafeAreaView's top inset, which the keyboard math otherwise misses. Edge-to-edge also
  // draws under the Android nav bar, and KAV's padding replaces the page's bottom padding,
  // so the scroll content clears the nav bar itself.
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'android' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          Platform.OS === 'android' && { paddingBottom: 24 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Create Username
            </Text>
            {status === 'loading' ? (
              <Text style={styles.subtitle}>Checking your session…</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <View style={styles.stepHeader}>
              {existingProfile ? (
                <Text accessibilityRole="header" style={styles.stepTitle}>
                  Ready when you are
                </Text>
              ) : null}
              {existingProfile ? (
                <Text style={styles.stepSubtitle}>
                  Your profile is set up. Complete your first assessment to discover your
                  V-Number™.
                </Text>
              ) : (
                <Text style={styles.stepSubtitle}>
                  Pick a nickname — <Text style={styles.boldText}>No Real Names.</Text> We’ll
                  use it to generate your anonymous username.
                </Text>
              )}
            </View>

            {existingProfile ? (
              <View style={styles.usernameCard}>
                <View style={styles.usernameIconWrap}>
                  <AtSign color="#3C6B3C" size={20} strokeWidth={2.4} />
                </View>
                <View style={styles.usernameBody}>
                  <Text style={styles.usernameLabel}>Anonymous username</Text>
                  <Text style={styles.usernameValue}>@{existingProfile.username}</Text>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.fieldBlock}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>Nickname</Text>
                    <Pressable
                      accessibilityRole="button"
                      disabled={submitting}
                      onPress={handleRegenerate}
                      style={({ pressed }) => [
                        styles.generateButton,
                        submitting && styles.generateButtonDisabled,
                        pressed && !submitting && styles.generateButtonPressed,
                      ]}
                      testID="onboarding-regenerate-username"
                    >
                      <RefreshCcw color="#3C6B3C" size={14} strokeWidth={2.4} />
                      <Text style={styles.generateButtonLabel}>Generate Nickname</Text>
                    </Pressable>
                  </View>
                  <TextInput
                    accessibilityHint="Letters and underscores only. Don't use your real name."
                    accessibilityLabel="Nickname"
                    style={[styles.input, !nickname.trim() && styles.placeholderScript]}
                    placeholder="No_real_names"
                    placeholderTextColor="#5F695C"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoFocus
                    maxLength={MAX_NICKNAME_LENGTH}
                    onChangeText={(value) => {
                      setNickname(value.slice(0, MAX_NICKNAME_LENGTH));
                      if (!handleSuffix && isValidNickname(value)) {
                        setHandleSuffix(generateHandleSuffix());
                      }
                      if (error) {
                        setError('');
                      }
                    }}
                    testID="onboarding-nickname-input"
                    value={nickname}
                  />
                  {nickname.length > 1 && !hasValidNickname ? (
                    <Text accessibilityLiveRegion="polite" style={styles.validationError}>
                      Only letters and underscores are permitted.
                    </Text>
                  ) : null}
                </View>

                <View style={styles.usernameCard}>
                  <View style={styles.usernameIconWrap}>
                    <AtSign color="#3C6B3C" size={20} strokeWidth={2.4} />
                  </View>
                  <View style={styles.usernameBody}>
                    <Text style={styles.usernameLabel}>Your New Username</Text>
                    <Text
                      accessibilityLabel={previewUsername ? `@${previewUsername}` : 'No username yet'}
                      style={styles.usernameValue}
                      testID="onboarding-username-preview"
                    >
                      {previewUsername ? `@${previewUsername}` : '—'}
                    </Text>
                    <Text style={styles.helperText}>
                      Your nickname plus a five-digit random number.
                    </Text>
                  </View>
                </View>

                {signupBirthYearUsable ? null : (
                  <View style={styles.fieldBlock}>
                    <Text style={styles.label}>Birth year</Text>
                    <TextInput
                      accessibilityLabel="Birth year"
                      style={styles.input}
                      placeholder="1990"
                      placeholderTextColor="#5F695C"
                      keyboardType="number-pad"
                      maxLength={4}
                      onChangeText={(value) => {
                        setBirthYear(value.replace(/[^0-9]/g, '').slice(0, 4));
                        if (error) {
                          setError('');
                        }
                      }}
                      testID="onboarding-birth-year-input"
                      value={birthYear}
                    />
                    <Text style={styles.helperText}>
                      We could not read the birth year from your sign-up, so we need it once
                      more to keep age gating in place.
                    </Text>
                    {birthYear.length > 0 && !birthYearInRange ? (
                      <Text accessibilityLiveRegion="polite" style={styles.validationError}>
                        Enter a valid year between 1900 and {currentYear}.
                      </Text>
                    ) : null}
                    {birthYearInRange && !manualBirthYearValid ? (
                      <Text accessibilityLiveRegion="polite" style={styles.validationError}>
                        You must be at least {MINIMUM_SIGNUP_AGE} years old.
                      </Text>
                    ) : null}
                  </View>
                )}
              </>
            )}

            {/* Beside the CTA, not at the top of the card: with the keyboard up a
                top-of-card error is off-screen right when the submit fails. */}
            {error ? (
              <Text accessibilityLiveRegion="polite" role="alert" style={styles.errorText}>
                {error}
              </Text>
            ) : null}

            <Pressable
              // Static name: the spinner replaces the label while submitting, and
              // this also keeps screen readers from reading "trademark" aloud.
              accessibilityLabel="Get your first V-Number"
              accessibilityRole="button"
              accessibilityState={{ busy: submitting }}
              disabled={!existingProfile && !canSubmit}
              onPress={handleStartAssessment}
              style={[
                styles.primaryButton,
                !existingProfile && !canSubmit && styles.primaryButtonDisabled,
              ]}
              testID="onboarding-start-first-assessment"
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonLabel}>Get Your First V-Number™</Text>
              )}
            </Pressable>
            <Text style={[styles.helperText, styles.textCenter]}>
              Ten quick questions. Afterwards you can choose to track testosterone, sleep,
              stress, and more.
            </Text>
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
    maxWidth: 440,
    gap: 18,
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
    gap: 18,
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
  stepHeader: {
    gap: 6,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F140E',
  },
  stepSubtitle: {
    fontSize: 16,
    lineHeight: 23,
    color: '#5F695C',
  },
  boldText: {
    fontWeight: '800',
    color: '#0F140E',
  },
  fieldBlock: {
    gap: 8,
  },
  // Wraps so the Generate button can drop below the label at large text sizes.
  labelRow: {
    minHeight: 44,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  // The fill matches the white card, so the border is the field's only edge and
  // needs 3:1 (#C9C2B1 was 1.77:1).
  input: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#857B66',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
    color: '#0F140E',
  },
  placeholderScript: {
    fontStyle: 'italic',
    fontWeight: '300',
  },
  helperText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5F695C',
  },
  textCenter: {
    textAlign: 'center',
  },
  validationError: {
    fontSize: 14,
    color: '#8A3220',
  },
  errorText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#8A3220',
  },
  usernameCard: {
    flexDirection: 'row',
    gap: 14,
    borderRadius: 20,
    backgroundColor: '#F7F3EA',
    borderWidth: 1,
    borderColor: '#E9E4D8',
    padding: 16,
    alignItems: 'flex-start',
  },
  usernameIconWrap: {
    width: 42,
    height: 42,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  usernameValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F140E',
  },
  // Outline, not filled: the CTA below is the one primary action on this card.
  generateButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3C6B3C',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  generateButtonPressed: {
    backgroundColor: '#E4ECDD',
  },
  generateButtonDisabled: {
    opacity: 0.5,
  },
  generateButtonLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3C6B3C',
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: '#3C6B3C',
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonLabel: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
});
