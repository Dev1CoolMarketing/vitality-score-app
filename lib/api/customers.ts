import { apiRequest } from '@/lib/api/client';

export type VitalityTrackingToggleKey =
  | 'includeTestosterone'
  | 'includeExercise'
  | 'includeSleep'
  | 'includeStress'
  | 'includeWeight';

export type VitalityTrackingPreferences = {
  includeTestosterone?: boolean;
  includeExercise?: boolean;
  includeSleep?: boolean;
  includeStress?: boolean;
  includeWeight?: boolean;
  testosteroneGoalNgDl?: number | null;
  // Personal daily targets behind the habit trends' goal pills. Unset falls back to
  // DEFAULT_LIFESTYLE_GOALS in lib/careTracking.ts.
  sleepGoalHours?: number | null;
  hydrationGoalOz?: number | null;
  exerciseGoalMinutes?: number | null;
  stressCeiling?: number | null;
};

export type OnboardingVitalityScore = {
  id: string;
  email: string;
  source: string;
  totalScore: number;
  completedMetricCount: number;
  scores: {
    erectionStrength: number;
    morningErections: number;
    libido: number;
    sexualThoughts: number;
    energyLevels: number;
    moodStability: number;
    strengthEndurance: number;
    concentrationSharpness: number;
    bodyComposition: number;
    sleepQuality: number;
  };
  band: {
    rangeLabel: string;
    label: string;
    color: string;
  };
  createdAt: string;
  claimedAt: string | null;
};

export type CustomerProfileRecord = {
  username: string;
  name?: string | null;
  birthYear: number;
  createdAt: string;
  updatedAt: string;
  vitalityPreferences?: VitalityTrackingPreferences;
};

export type CustomerProfileMutationResponse = CustomerProfileRecord & {
  onboardingVitalityScore?: OnboardingVitalityScore | null;
};

export interface CustomerProfileEnvelope {
  profile: CustomerProfileRecord;
  favorites: CustomerFavoriteStore[];
}

export interface CustomerFavoriteStore {
  id: string;
  name: string;
  city: string;
  state: string;
  status: string;
  slug: string;
  imageUrl?: string | null;
}

export const customersApi = {
  me: (token: string) =>
    apiRequest<CustomerProfileEnvelope>('/customers/me', {
      token,
    }),
  addFavorite: (token: string, storeId: string) =>
    apiRequest<CustomerFavoriteStore[]>(`/customers/me/favorites/${storeId}`, {
      method: 'POST',
      token,
    }),
  removeFavorite: (token: string, storeId: string) =>
    apiRequest<CustomerFavoriteStore[]>(`/customers/me/favorites/${storeId}`, {
      method: 'DELETE',
      token,
    }),
  createProfile: (
    token: string,
    payload: {
      name: string;
      birthYear: number;
      username?: string;
      termsAccepted?: true;
      termsVersion?: string;
      termsAcceptedAt?: string;
    },
  ) =>
    apiRequest<CustomerProfileMutationResponse>(
      '/customers/me/profile',
      {
        method: 'POST',
        token,
        body: payload,
      },
    ),
  saveProfile: (
    token: string,
    payload: {
      name: string;
      birthYear: number;
      username?: string;
      termsAccepted?: true;
      termsVersion?: string;
      termsAcceptedAt?: string;
    },
  ) =>
    apiRequest<CustomerProfileMutationResponse>(
      '/customers/me/profile',
      {
        method: 'POST',
        token,
        body: payload,
      },
    ),
  regenerateUsername: (token: string) =>
    apiRequest<CustomerProfileRecord>('/customers/me/profile/regenerate-username', {
      method: 'POST',
      token,
    }),
  updateVitalityPreferences: (token: string, payload: VitalityTrackingPreferences) =>
    apiRequest<{ vitalityPreferences: VitalityTrackingPreferences; updatedAt: string }>(
      '/customers/me/vitality-preferences',
      {
        method: 'PATCH',
        token,
        body: payload,
      },
    ),
};
