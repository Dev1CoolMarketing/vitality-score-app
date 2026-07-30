import type { HormoneLog } from '@/lib/api/hormoneLogs';
import { VITALITY_WORD, VITALITY_WORD_LC } from '@/lib/branding';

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
  /** [light, dark] — use instead of `color` when the hue renders as text. */
  textColor: readonly [string, string];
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
    /** Fill hue — rings, bars, swatches. Matches the T-shots domain palette. */
    color: string;
    label: string;
    max: number;
    metricOrder: EnergyScoreKey[];
    shortLabel: string;
    /**
     * [light, dark] tone for rendering the hue as TEXT. `color` is tuned as a
     * fill and drops as low as 2.01:1 on a light card, so anything setting this
     * hue on a Text must use these instead.
     */
    textColor: readonly [string, string];
    tint: string;
  }
> = {
  sexualVitalityScore: {
    label: `Sexual ${VITALITY_WORD}`,
    shortLabel: 'Sexual',
    color: '#EE4444',
    textColor: ['#B3261E', '#EE4444'],
    tint: '#F2E6E6',
    max: 40,
    metricOrder: [
      'erectionStrength',
      'morningErections',
      'libido',
      'sexualThoughts',
    ],
  },
  mentalVitalityScore: {
    label: `Mental ${VITALITY_WORD}`,
    shortLabel: 'Mental',
    color: '#EEAA44',
    textColor: ['#8A5A00', '#EEAA44'],
    tint: '#FAEDD7',
    max: 30,
    metricOrder: ['energyLevels', 'concentrationSharpness', 'moodStability'],
  },
  physicalVitalityScore: {
    label: `Physical ${VITALITY_WORD}`,
    shortLabel: 'Physical',
    color: '#44AAEE',
    textColor: ['#00629E', '#44AAEE'],
    tint: '#E0F1FC',
    max: 30,
    metricOrder: ['strengthEndurance', 'bodyComposition', 'sleepQuality'],
  },
};

export const instructionsBullets = [
  `0 = Depleted Masculine ${VITALITY_WORD} (worst state)`,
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
  erectionStrength: 'Erection\nStrength',
  morningErections: 'Morning\nErections',
  libido: 'Libido /\nSex Drive',
  sexualThoughts: 'Spontaneous\nSexual Thoughts',
  energyLevels: 'Mental Energy\nand Motivation',
  moodStability: 'Mood',
  strengthEndurance: 'Strength\nand Endurance',
  concentrationSharpness: 'Concentration\nand Mental\nSharpness',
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
      textColor: config.textColor,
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

// `color` is the fill (swatches, borders, ring accents) and matches T-shots.
// `textColor` is [light, dark] for rendering a band hue as text — the raw fills
// drop to 1.53:1 (the yellow) on a light card.
export const vitalityBands = [
  {
    min: 80,
    max: 100,
    rangeLabel: '80 - 100',
    label: `Strong ${VITALITY_WORD_LC}`,
    color: '#16a34a',
    textColor: ['#12703A', '#4ADE80'],
    tint: '#dcfce7',
  },
  {
    min: 60,
    max: 79,
    rangeLabel: '60 - 79',
    label: `Mildly depleted ${VITALITY_WORD_LC}`,
    color: '#facc15',
    textColor: ['#7A5C1E', '#facc15'],
    tint: '#fef9c3',
  },
  {
    min: 40,
    max: 59,
    rangeLabel: '40 - 59',
    label: `Moderately depleted ${VITALITY_WORD_LC} — consider medical evaluation`,
    color: '#f97316',
    textColor: ['#9C4221', '#f97316'],
    tint: '#ffedd5',
  },
  {
    min: 0,
    max: 39,
    rangeLabel: 'Below 40',
    label:
      `Severely depleted ${VITALITY_WORD_LC} generally associated with noticeable negative impact to quality of life, overall sense of wellbeing, and sexual health.`,
    color: '#ef4444',
    textColor: ['#B3261E', '#ef4444'],
    tint: '#fee2e2',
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
