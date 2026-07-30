import type { EnergyScoreKey } from '@/lib/vitality';

import {
  vitalityMetricCopy,
  type SupplementalSection,
} from '@/components/vitality/copy';
import { TRADEMARK_NAME } from '@/lib/branding';

export type CategoryIcon = 'heart' | 'zap' | 'brain' | 'moon';

export type MetricDescriptor = {
  id: EnergyScoreKey;
  label: string;
  definition: string;
  supplementalSections?: SupplementalSection[];
  low: { anchor: string; detail: string };
  high: { anchor: string; detail: string };
  selectedDescriptors?: Record<number, string>;
};

export type VitalityCategory = {
  id: string;
  label: string;
  icon: CategoryIcon;
  accentColor: string;
  accentTint: string;
  metricOrder: EnergyScoreKey[];
  metrics: Record<string, MetricDescriptor>;
};

const buildSelectedDescriptors = (
  descriptors: readonly string[],
  startAt = 0,
): Record<number, string> =>
  descriptors.reduce<Record<number, string>>((acc, descriptor, index) => {
    acc[index + startAt] = descriptor;
    return acc;
  }, {});

const buildMetricDescriptor = (metricId: EnergyScoreKey): MetricDescriptor => {
  const metricCopy = vitalityMetricCopy[metricId];
  return {
    id: metricId,
    label: metricCopy.label,
    definition: metricCopy.definition,
    supplementalSections: metricCopy.supplementalSections,
    low: metricCopy.low,
    high: metricCopy.high,
    selectedDescriptors: buildSelectedDescriptors(metricCopy.selectedDescriptors),
  };
};

export const vitalityMetricDescriptors: Record<EnergyScoreKey, MetricDescriptor> =
  {
    erectionStrength: buildMetricDescriptor('erectionStrength'),
    morningErections: buildMetricDescriptor('morningErections'),
    libido: buildMetricDescriptor('libido'),
    sexualThoughts: buildMetricDescriptor('sexualThoughts'),
    energyLevels: buildMetricDescriptor('energyLevels'),
    moodStability: buildMetricDescriptor('moodStability'),
    strengthEndurance: buildMetricDescriptor('strengthEndurance'),
    concentrationSharpness: buildMetricDescriptor('concentrationSharpness'),
    bodyComposition: buildMetricDescriptor('bodyComposition'),
    sleepQuality: buildMetricDescriptor('sleepQuality'),
  };

export const vitalityCategories: VitalityCategory[] = [
  {
    id: 'sexual-health',
    label: `Sexual ${TRADEMARK_NAME}™`,
    icon: 'heart',
    accentColor: '#2E5530',
    accentTint: '#E7EED7',
    metricOrder: [
      'erectionStrength',
      'morningErections',
      'libido',
      'sexualThoughts',
    ],
    metrics: {
      erectionStrength: vitalityMetricDescriptors.erectionStrength,
      morningErections: vitalityMetricDescriptors.morningErections,
      libido: vitalityMetricDescriptors.libido,
      sexualThoughts: vitalityMetricDescriptors.sexualThoughts,
    },
  },
  {
    id: 'mental-vitality',
    label: `Mental ${TRADEMARK_NAME}™`,
    icon: 'brain',
    accentColor: '#447744',
    accentTint: '#EEF3E6',
    metricOrder: [
      'energyLevels',
      'concentrationSharpness',
      'moodStability',
    ],
    metrics: {
      energyLevels: vitalityMetricDescriptors.energyLevels,
      concentrationSharpness:
        vitalityMetricDescriptors.concentrationSharpness,
      moodStability: vitalityMetricDescriptors.moodStability,
    },
  },
  {
    id: 'physical-vitality',
    label: `Physical ${TRADEMARK_NAME}™`,
    icon: 'zap',
    accentColor: '#9DB87C',
    accentTint: '#F7F3EA',
    metricOrder: ['strengthEndurance', 'bodyComposition', 'sleepQuality'],
    metrics: {
      strengthEndurance: vitalityMetricDescriptors.strengthEndurance,
      bodyComposition: vitalityMetricDescriptors.bodyComposition,
      sleepQuality: vitalityMetricDescriptors.sleepQuality,
    },
  },
];

export const findMetricDescriptor = (
  metricId: EnergyScoreKey,
): MetricDescriptor => vitalityMetricDescriptors[metricId];

export const buildSliderDescriptorMap = (
  descriptors: readonly string[],
  startAt = 0,
): Record<number, string> => buildSelectedDescriptors(descriptors, startAt);
