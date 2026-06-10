import type { HormoneLog } from '@/lib/api/hormoneLogs';

export type EnergyScoreKey =
  | 'erectionStrength'
  | 'morningErections'
  | 'libido'
  | 'sexualThoughts'
  | 'energyLevels'
  | 'moodStability'
  | 'strengthEndurance'
  | 'concentrationSharpness'
  | 'bodyComposition'
  | 'sleepQuality';

export type EnergyScores = Record<EnergyScoreKey, number | null>;

export type VitalityTrendCategoryKey =
  | 'sexualVitalityScore'
  | 'mentalVitalityScore'
  | 'physicalVitalityScore';

export type VitalityCategoryScoreSummary = {
  average: number | null;
  color: string;
  isComplete: boolean;
  key: VitalityTrendCategoryKey;
  label: string;
  max: number;
  ratedCount: number;
  shortLabel: string;
  tint: string;
  value: number | null;
};

export const vitalityMetricOrder: EnergyScoreKey[] = [
  'erectionStrength',
  'morningErections',
  'libido',
  'sexualThoughts',
  'energyLevels',
  'concentrationSharpness',
  'moodStability',
  'strengthEndurance',
  'bodyComposition',
  'sleepQuality',
];

export const vitalityTrendCategoryConfig: Record<
  VitalityTrendCategoryKey,
  {
    color: string;
    label: string;
    max: number;
    metricOrder: EnergyScoreKey[];
    shortLabel: string;
    tint: string;
  }
> = {
  sexualVitalityScore: {
    label: 'Sexual Score',
    shortLabel: 'Sexual',
    color: '#2E5530',
    tint: '#E7EED7',
    max: 40,
    metricOrder: [
      'erectionStrength',
      'morningErections',
      'libido',
      'sexualThoughts',
    ],
  },
  mentalVitalityScore: {
    label: 'Mental Score',
    shortLabel: 'Mental',
    color: '#447744',
    tint: '#EEF3E6',
    max: 30,
    metricOrder: ['energyLevels', 'concentrationSharpness', 'moodStability'],
  },
  physicalVitalityScore: {
    label: 'Physical Score',
    shortLabel: 'Physical',
    color: '#9DB87C',
    tint: '#F7F3EA',
    max: 30,
    metricOrder: ['strengthEndurance', 'bodyComposition', 'sleepQuality'],
  },
};

export const instructionsBullets = [
  '0 = Depleted Masculine Vitality (worst state)',
  '10 = Like in your sexual prime (peak state)',
];

export const buildEmptyEnergyScores = (): EnergyScores => ({
  erectionStrength: null,
  morningErections: null,
  libido: null,
  sexualThoughts: null,
  energyLevels: null,
  moodStability: null,
  strengthEndurance: null,
  concentrationSharpness: null,
  bodyComposition: null,
  sleepQuality: null,
});

export const energyLabelMap: Record<EnergyScoreKey, string> = {
  erectionStrength: 'Erection\nStrength\nScore',
  morningErections: 'Morning\nErections\nScore',
  libido: 'Libido /\nSex Drive\nScore',
  sexualThoughts: 'Sexual\nThoughts',
  energyLevels: 'Mental Energy\nand Motivation\nScore',
  moodStability: 'Mood\nScore',
  strengthEndurance: 'Strength\nand Endurance',
  concentrationSharpness: 'Concentration\nand Mental\nSharpness\nScore',
  bodyComposition: 'Body\nComposition',
  sleepQuality: 'Sleep\nQuality',
};

export const buildEnergyScoresFromLog = (
  log?: HormoneLog | null,
): EnergyScores => ({
  erectionStrength: log?.erectionStrength ?? null,
  morningErections: log?.morningErections ?? null,
  libido: log?.libido ?? null,
  sexualThoughts: log?.sexualThoughts ?? null,
  energyLevels: log?.energyLevels ?? null,
  moodStability: log?.moodStability ?? null,
  strengthEndurance: log?.strengthEndurance ?? null,
  concentrationSharpness: log?.concentrationSharpness ?? null,
  bodyComposition: log?.bodyComposition ?? null,
  sleepQuality: log?.sleepQuality ?? null,
});

const averageScoreValues = (values: (number | null | undefined)[]) => {
  const numericValues = values.filter(
    (value): value is number => typeof value === 'number',
  );
  if (!numericValues.length) return null;
  return Number(
    (
      numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length
    ).toFixed(1),
  );
};

export const getVitalityTrendCategoryScore = (
  log: HormoneLog,
  categoryKey: VitalityTrendCategoryKey,
) =>
  averageScoreValues(
    vitalityTrendCategoryConfig[categoryKey].metricOrder.map(
      (metricKey) => log[metricKey] ?? null,
    ),
  );

export const summarizeVitalityCategoryScores = (
  scores: Partial<Record<EnergyScoreKey, number | null | undefined>>,
): VitalityCategoryScoreSummary[] =>
  (
    Object.entries(vitalityTrendCategoryConfig) as [
      VitalityTrendCategoryKey,
      (typeof vitalityTrendCategoryConfig)[VitalityTrendCategoryKey],
    ][]
  ).map(([key, config]) => {
    const values = config.metricOrder.map((metricKey) => scores[metricKey] ?? null);
    const numericValues = values.filter(
      (value): value is number => typeof value === 'number',
    );

    return {
      key,
      label: config.label,
      shortLabel: config.shortLabel,
      color: config.color,
      tint: config.tint,
      max: config.max,
      value: numericValues.length
        ? numericValues.reduce((sum, value) => sum + value, 0)
        : null,
      average: averageScoreValues(values),
      ratedCount: numericValues.length,
      isComplete: numericValues.length === config.metricOrder.length,
    };
  });

export const vitalityBands = [
  {
    min: 80,
    max: 100,
    rangeLabel: '80 - 100',
    label: 'Strong vitality',
    color: '#447744',
    tint: '#E7EED7',
  },
  {
    min: 60,
    max: 79,
    rangeLabel: '60 - 79',
    label: 'Mildly depleted vitality',
    color: '#9DB87C',
    tint: '#EEF3E6',
  },
  {
    min: 40,
    max: 59,
    rangeLabel: '40 - 59',
    label: 'Moderately depleted vitality — consider medical evaluation',
    color: '#B7791F',
    tint: '#F3E7D2',
  },
  {
    min: 0,
    max: 39,
    rangeLabel: 'Below 40',
    label:
      'Severely depleted vitality generally associated with noticeable negative impact to quality of life, overall sense of wellbeing, and sexual health.',
    color: '#8A3220',
    tint: '#F4E7E1',
  },
] as const;

export type VitalityBand = (typeof vitalityBands)[number];

export const getVitalityBand = (score: number): VitalityBand =>
  vitalityBands.find((band) => score >= band.min && score <= band.max) ??
  vitalityBands[vitalityBands.length - 1];

export const summarizeEnergyScores = (scores: EnergyScores) => {
  const values = Object.values(scores).filter(
    (value): value is number => typeof value === 'number',
  );
  const count = values.length;
  const total = values.reduce((sum, value) => sum + value, 0);
  const score = count === vitalityMetricOrder.length ? total : null;
  const band = score !== null ? getVitalityBand(score) : null;
  return {
    count,
    total,
    score,
    band,
    label: `${count}/${vitalityMetricOrder.length} rated`,
  };
};
