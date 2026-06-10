import {
  buildEmptyEnergyScores,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';

describe('summarizeVitalityCategoryScores', () => {
  it('returns category totals with the expected maxima', () => {
    const scores = {
      ...buildEmptyEnergyScores(),
      erectionStrength: 7,
      morningErections: 8,
      libido: 6,
      sexualThoughts: 7,
      energyLevels: 8,
      concentrationSharpness: 9,
      moodStability: 7,
      strengthEndurance: 9,
      bodyComposition: 8,
      sleepQuality: 7,
    };

    expect(summarizeVitalityCategoryScores(scores)).toEqual([
      expect.objectContaining({
        shortLabel: 'Sexual',
        value: 28,
        max: 40,
        average: 7,
        ratedCount: 4,
        isComplete: true,
      }),
      expect.objectContaining({
        shortLabel: 'Mental',
        value: 24,
        max: 30,
        average: 8,
        ratedCount: 3,
        isComplete: true,
      }),
      expect.objectContaining({
        shortLabel: 'Physical',
        value: 24,
        max: 30,
        average: 8,
        ratedCount: 3,
        isComplete: true,
      }),
    ]);
  });

  it('marks incomplete categories when metrics are missing', () => {
    const scores = buildEmptyEnergyScores();
    scores.erectionStrength = 6;
    scores.morningErections = 5;

    expect(summarizeVitalityCategoryScores(scores)[0]).toEqual(
      expect.objectContaining({
        shortLabel: 'Sexual',
        value: 11,
        max: 40,
        average: 5.5,
        ratedCount: 2,
        isComplete: false,
      }),
    );
  });
});
