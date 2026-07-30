import dayjs from 'dayjs';

import {
  buildHabitCorrelationInsight,
  buildHabitOverlaySeries,
  buildTodayLifestyle,
  DEFAULT_LIFESTYLE_GOALS,
  getGoalProgress,
  getRecentSleepMedian,
  getStressBucket,
  isLifestyleOnlyLog,
  lifestyleOverlayMetrics,
  resolveLifestyleGoals,
} from '@/lib/careTracking';
import type { HormoneLog } from '@/lib/api/hormoneLogs';

const baseLog = (overrides: Partial<HormoneLog>): HormoneLog =>
  ({
    id: 'log-1',
    logType: 'vitality',
    testosteroneLevel: null,
    estradiolLevel: null,
    doseMg: null,
    formFactor: null,
    dateTaken: dayjs().toISOString(),
    moodScore: null,
    moodNotes: null,
    createdAt: dayjs().toISOString(),
    ...overrides,
  }) as HormoneLog;

const metricFor = (key: string) =>
  lifestyleOverlayMetrics.find((metric) => metric.key === key)!;

describe('resolveLifestyleGoals', () => {
  it('falls back to defaults when nothing is saved', () => {
    expect(resolveLifestyleGoals(undefined)).toEqual(DEFAULT_LIFESTYLE_GOALS);
    expect(resolveLifestyleGoals(null)).toEqual(DEFAULT_LIFESTYLE_GOALS);
  });

  it('keeps saved goals that sit inside their bounds', () => {
    expect(resolveLifestyleGoals({ sleepGoalHours: 7, hydrationGoalOz: 64 })).toEqual({
      ...DEFAULT_LIFESTYLE_GOALS,
      sleepGoalHours: 7,
      hydrationGoalOz: 64,
    });
  });

  it('ignores out-of-bounds and non-numeric values from the jsonb blob', () => {
    expect(
      resolveLifestyleGoals({
        sleepGoalHours: 99,
        stressCeiling: 0,
        exerciseGoalMinutes: Number.NaN,
        hydrationGoalOz: null,
      }),
    ).toEqual(DEFAULT_LIFESTYLE_GOALS);
  });
});

describe('buildTodayLifestyle', () => {
  it('never targets a vitality assessment for editing', () => {
    // Patching an assessment would overwrite scored metrics and retroactively
    // change a saved score, so logId must stay null here.
    const today = buildTodayLifestyle([
      baseLog({
        id: 'assessment',
        sleepHours: 7,
        sleepQuality: 8,
        energyLevels: 6,
        libido: 5,
      }),
    ]);

    expect(today.logId).toBeNull();
    expect(today.sleepHours).toBe(7);
  });

  it('targets a lifestyle-only log when one exists', () => {
    const today = buildTodayLifestyle([
      baseLog({ id: 'habits', hydrationOz: 40 }),
      baseLog({ id: 'assessment', energyLevels: 6 }),
    ]);

    expect(today.logId).toBe('habits');
  });

  it('merges newest-wins per field across the day', () => {
    const base = dayjs().startOf('day');
    const today = buildTodayLifestyle([
      baseLog({
        id: 'morning',
        dateTaken: base.hour(8).toISOString(),
        sleepHours: 6,
        stressLevel: 8,
      }),
      baseLog({
        id: 'evening',
        dateTaken: base.hour(20).toISOString(),
        stressLevel: 2,
      }),
    ]);

    // Evening wins for stress; sleep survives because evening never set it.
    expect(today.stressLevel).toBe(2);
    expect(today.sleepHours).toBe(6);
    expect(today.loggedCount).toBe(2);
  });

  it('ignores logs from other days', () => {
    const today = buildTodayLifestyle([
      baseLog({
        id: 'yesterday',
        dateTaken: dayjs().subtract(1, 'day').toISOString(),
        hydrationOz: 99,
      }),
    ]);

    expect(today.hydrationOz).toBeNull();
    expect(today.loggedCount).toBe(0);
  });
});

describe('isLifestyleOnlyLog', () => {
  it('separates habit entries from scored assessments', () => {
    expect(isLifestyleOnlyLog(baseLog({ hydrationOz: 32 }))).toBe(true);
    expect(isLifestyleOnlyLog(baseLog({ hydrationOz: 32, libido: 7 }))).toBe(false);
    expect(isLifestyleOnlyLog(baseLog({ logType: 'monthly', hydrationOz: 32 }))).toBe(false);
  });
});

describe('getGoalProgress', () => {
  it('fills proportionally for the three higher-is-better metrics', () => {
    expect(getGoalProgress('hydrationOz', 50, DEFAULT_LIFESTYLE_GOALS)).toBeCloseTo(0.5);
    expect(getGoalProgress('sleepHours', 8, DEFAULT_LIFESTYLE_GOALS)).toBe(1);
    expect(
      getGoalProgress('exerciseDurationMinutes', 15, DEFAULT_LIFESTYLE_GOALS),
    ).toBeCloseTo(0.5);
    // Clamped, so beating the goal doesn't overflow the track.
    expect(
      getGoalProgress('exerciseDurationMinutes', 600, DEFAULT_LIFESTYLE_GOALS),
    ).toBe(1);
  });

  it('inverts stress so being under the ceiling is a full bar', () => {
    const goals = { ...DEFAULT_LIFESTYLE_GOALS, stressCeiling: 4 };
    expect(getGoalProgress('stressLevel', 2, goals)).toBe(1);
    expect(getGoalProgress('stressLevel', 4, goals)).toBe(1);
    // Drains past the ceiling rather than emptying at once.
    const mild = getGoalProgress('stressLevel', 6, goals);
    const severe = getGoalProgress('stressLevel', 10, goals);
    expect(mild).toBeGreaterThan(severe);
    expect(severe).toBe(0);
  });

  it('reports no progress for an unlogged metric', () => {
    expect(getGoalProgress('sleepHours', null, DEFAULT_LIFESTYLE_GOALS)).toBe(0);
  });
});

describe('getStressBucket', () => {
  it('reads legacy odd values back to the nearest bucket', () => {
    expect(getStressBucket(2)?.label).toBe('Calm');
    expect(getStressBucket(5)?.label).toBe('Mild');
    expect(getStressBucket(9)?.label).toBe('High');
    expect(getStressBucket(null)).toBeNull();
  });
});

describe('getRecentSleepMedian', () => {
  it('uses the median so one bad night does not drag the suggestion down', () => {
    const logs = [7, 7.5, 8, 3, 7.5].map((hours, index) =>
      baseLog({
        id: `n${index}`,
        dateTaken: dayjs().subtract(index, 'day').toISOString(),
        sleepHours: hours,
      }),
    );

    expect(getRecentSleepMedian(logs)).toBe(7.5);
  });

  it('rounds to the half hour the stepper works in', () => {
    const logs = [7.2, 7.4].map((hours, index) =>
      baseLog({
        id: `n${index}`,
        dateTaken: dayjs().subtract(index, 'day').toISOString(),
        sleepHours: hours,
      }),
    );

    expect(getRecentSleepMedian(logs)).toBe(7.5);
  });

  it('returns null with nothing in the trailing week', () => {
    expect(getRecentSleepMedian([])).toBeNull();
    expect(
      getRecentSleepMedian([
        baseLog({ dateTaken: dayjs().subtract(30, 'day').toISOString(), sleepHours: 8 }),
      ]),
    ).toBeNull();
  });
});

describe('buildHabitOverlaySeries', () => {
  it('uses the latest valid value per day instead of weighting repeated edits', () => {
    const baseDate = dayjs().startOf('day').hour(20);
    const overlay = buildHabitOverlaySeries({
      baseDate,
      logs: [
        baseLog({
          id: 'morning',
          dateTaken: baseDate.hour(8).toISOString(),
          sleepHours: 6,
        }),
        baseLog({
          id: 'evening',
          dateTaken: baseDate.hour(18).toISOString(),
          sleepHours: 8,
        }),
        baseLog({
          id: 'invalid',
          dateTaken: baseDate.subtract(1, 'day').toISOString(),
          sleepHours: 400,
        }),
      ],
      metric: metricFor('sleepHours'),
      range: '3m',
    });

    expect(
      overlay.points
        .map((point) => point.value)
        .filter((value): value is number => typeof value === 'number'),
    ).toEqual([8]);
  });

  it('reads hydration off the log field the API now returns', () => {
    const baseDate = dayjs().startOf('day').hour(20);
    const overlay = buildHabitOverlaySeries({
      baseDate,
      logs: [baseLog({ dateTaken: baseDate.hour(9).toISOString(), hydrationOz: 72 })],
      metric: metricFor('hydrationOz'),
      range: '3m',
    });

    expect(
      overlay.points
        .map((point) => point.value)
        .filter((value): value is number => typeof value === 'number'),
    ).toEqual([72]);
  });
});

describe('buildHabitCorrelationInsight', () => {
  const overlayWith = (values: (number | undefined)[]) => ({
    maxValue: 10,
    metric: metricFor('sleepHours'),
    pairedBucketCount: values.filter((value) => typeof value === 'number').length,
    points: values.map((value, index) => ({
      dateKey: `2026-01-${String(index + 1).padStart(2, '0')}`,
      label: `W${index + 1}`,
      value,
    })),
  });

  it('asks for more history rather than comparing too few paired periods', () => {
    const insight = buildHabitCorrelationInsight({
      overlay: overlayWith([6, 7, 8]),
      scorePoints: [{ value: 50 }, { value: 55 }, { value: 60 }],
    });

    expect(insight.hasEnoughData).toBe(false);
    expect(insight.detail).toContain('a few more assessments');
  });

  it('describes the gap between higher and lower habit periods without claiming cause', () => {
    const insight = buildHabitCorrelationInsight({
      overlay: overlayWith([5, 5, 5, 9, 9, 9]),
      scorePoints: [
        { value: 40 },
        { value: 42 },
        { value: 41 },
        { value: 70 },
        { value: 72 },
        { value: 71 },
      ],
    });

    expect(insight.hasEnoughData).toBe(true);
    expect(insight.detail).toContain('30 points higher');
    expect(insight.detail).not.toMatch(/caus|because|improv/i);
  });

  it('reports a flat result when the score barely moves across the split', () => {
    const insight = buildHabitCorrelationInsight({
      overlay: overlayWith([5, 5, 5, 9, 9, 9]),
      scorePoints: [
        { value: 60 },
        { value: 60 },
        { value: 60 },
        { value: 61 },
        { value: 60 },
        { value: 60 },
      ],
    });

    expect(insight.hasEnoughData).toBe(true);
    expect(insight.detail).toContain('about the same');
  });
});
