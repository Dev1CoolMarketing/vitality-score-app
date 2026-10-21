import { vitalityBarGradients } from '@/components/vitality/VitalityOverviewBars';

/**
 * The Home dashboard's V-Number™ dial settings, shared so the onboarding
 * walkthrough previews the same ring the user will see on Home.
 */
export const DASHBOARD_RING_GRADIENTS = {
  sexualVitalityScore: vitalityBarGradients.sexualVitalityScore,
  mentalVitalityScore: vitalityBarGradients.mentalVitalityScore,
  physicalVitalityScore: vitalityBarGradients.physicalVitalityScore,
} as const;
export const DASHBOARD_RING_MARKER_COLOR = 'rgba(255,255,255,0.74)';
export const DASHBOARD_RING_SIZE = 228;
