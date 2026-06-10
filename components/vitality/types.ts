import type { VitalityTrackingPreferences } from '@/lib/api/customers';

export type VitalityTrackingFieldErrorKey =
  | 'testosteroneLevel'
  | 'exerciseDurationMinutes'
  | 'sleepHours'
  | 'stressLevel'
  | 'weightLbs'
  | 'vitalityRequired';

export type VitalityTrackingFieldErrors = Partial<
  Record<VitalityTrackingFieldErrorKey, string>
>;

export type VitalityTrackingValues = {
  preferences: VitalityTrackingPreferences;
  testosteroneLevel: string;
  exerciseDurationMinutes: string;
  exerciseIntensity: string;
  sleepHours: string;
  stressLevel: string;
  weightLbs: string;
  notes: string;
};

export type VitalityTrackingDraftValues = {
  preferences: VitalityTrackingPreferences;
  testosteroneLevel: string;
  exerciseDurationMinutes: string;
  exerciseIntensity: string;
  sleepHours: number | null;
  stressLevel: number | null;
  weightLbs: string;
  notes: string;
};
