export type UserRole = 'admin' | 'user' | 'vendor' | 'customer';
export type AuthAudience = Extract<UserRole, 'vendor' | 'customer'>;

/** Minimum age (in years) required to create an account or take the assessment. */
export const MINIMUM_SIGNUP_AGE = 18;

/**
 * Birth-year based age gate. We intentionally use birth year only (the value the
 * rest of the system stores) rather than a full date of birth: a user is treated
 * as eligible when they turn at least MINIMUM_SIGNUP_AGE at any point in the
 * current year. `referenceYear` is injectable for testing.
 */
export function isAtLeastMinimumAge(
  birthYear: number,
  referenceYear: number = new Date().getFullYear(),
): boolean {
  if (!Number.isInteger(birthYear)) {
    return false;
  }
  return referenceYear - birthYear >= MINIMUM_SIGNUP_AGE;
}

/** Largest birth year that still satisfies the minimum-age gate for a given year. */
export function maximumEligibleBirthYear(
  referenceYear: number = new Date().getFullYear(),
): number {
  return referenceYear - MINIMUM_SIGNUP_AGE;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  firstName?: string | null;
  lastName?: string | null;
  vendorId?: string | null;
  vendorName?: string | null;
  vendorDescription?: string | null;
  createdAt: string;
  updatedAt: string;
  /**
   * Birth year captured at sign-up (from Supabase user_metadata) before a
   * customer profile exists. Lets onboarding pre-fill the field instead of
   * asking twice. Once a profile exists, customerProfile.birthYear is canonical.
   */
  birthYear?: number | null;
  customerProfile?: {
    username: string;
    name?: string | null;
    birthYear: number;
    vitalityPreferences?: {
      includeTestosterone?: boolean;
      includeExercise?: boolean;
      includeSleep?: boolean;
      includeStress?: boolean;
      includeWeight?: boolean;
      testosteroneGoalNgDl?: number | null;
    } | null;
  } | null;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresIn: number;
}

export interface TokenResponse extends AuthTokens {
  user: AuthUser;
}

export interface RegisterUserRequest {
  email: string;
  password: string;
}

export interface RegisterCustomerRequest extends RegisterUserRequest {
  name?: string;
  birthYear?: number;
  termsAccepted: true;
  termsVersion: string;
  termsAcceptedAt?: string;
}

export interface LoginRequest extends RegisterUserRequest {
  audience?: AuthAudience;
  birthYear?: number;
  name?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
  role?: AuthAudience;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ResendVerificationRequest {
  email: string;
  redirectTo?: string;
}
