import { fireEvent, render } from '@testing-library/react-native';
import dayjs from 'dayjs';
import { View as MockView } from 'react-native';

import VitalityScoreOverTime from '@/components/vitality/VitalityScoreOverTime';
import type { HormoneLog } from '@/lib/api/hormoneLogs';

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children: any }) => (
    <MockView>{children}</MockView>
  ),
}));

jest.mock('react-native-gifted-charts', () => ({
  LineChart: (props: any) => <MockView {...props} />,
}));

let logCounter = 0;

const createLog = (overrides: Partial<HormoneLog> = {}): HormoneLog => {
  logCounter += 1;
  const dateTaken = overrides.dateTaken ?? dayjs().toISOString();
  return {
    id: overrides.id ?? `log-${logCounter}`,
    logType: overrides.logType ?? 'monthly',
    defaultedMetrics: overrides.defaultedMetrics ?? null,
    testosteroneLevel: overrides.testosteroneLevel ?? null,
    estradiolLevel: overrides.estradiolLevel ?? null,
    doseMg: overrides.doseMg ?? null,
    formFactor: overrides.formFactor ?? null,
    hormoneTestType: overrides.hormoneTestType ?? null,
    hormoneUnit: overrides.hormoneUnit ?? null,
    referenceRangeLow: overrides.referenceRangeLow ?? null,
    referenceRangeHigh: overrides.referenceRangeHigh ?? null,
    labName: overrides.labName ?? null,
    dateTaken,
    moodScore: overrides.moodScore ?? null,
    moodNotes: overrides.moodNotes ?? null,
    erectionStrength: overrides.erectionStrength ?? null,
    morningErections: overrides.morningErections ?? null,
    libido: overrides.libido ?? null,
    sexualThoughts: overrides.sexualThoughts ?? null,
    energyLevels: overrides.energyLevels ?? null,
    moodStability: overrides.moodStability ?? null,
    strengthEndurance: overrides.strengthEndurance ?? null,
    concentrationSharpness: overrides.concentrationSharpness ?? null,
    bodyComposition: overrides.bodyComposition ?? null,
    sleepQuality: overrides.sleepQuality ?? null,
    exerciseDurationMinutes: overrides.exerciseDurationMinutes ?? null,
    exerciseIntensity: overrides.exerciseIntensity ?? null,
    sleepHours: overrides.sleepHours ?? null,
    stressLevel: overrides.stressLevel ?? null,
    weightLbs: overrides.weightLbs ?? null,
    createdAt: overrides.createdAt ?? dateTaken,
  };
};

const createVitalityLog = (offsetDays: number, value: number) => {
  const dateTaken = dayjs().subtract(offsetDays, 'day').hour(9).toISOString();
  return createLog({
    logType: 'vitality',
    dateTaken,
    createdAt: dateTaken,
    erectionStrength: value,
    morningErections: value,
    libido: value,
    sexualThoughts: value,
    energyLevels: value,
    moodStability: value,
    strengthEndurance: value,
    concentrationSharpness: value,
    bodyComposition: value,
    sleepQuality: value,
  });
};

describe('VitalityScoreOverTime', () => {
  beforeEach(() => {
    logCounter = 0;
  });

  it('shows the assessment count, 90-day delta, and year bars', () => {
    const logs = [
      createVitalityLog(0, 8),
      createVitalityLog(35, 6),
      createVitalityLog(95, 4),
    ];
    const { getByTestId, getByText } = render(
      <VitalityScoreOverTime logs={logs} onOpenAssessmentTimeline={jest.fn()} />,
    );

    expect(getByTestId('trends-vitality-assessment-count').props.children).toBe(3);
    expect(getByTestId('trends-vitality-90d-delta').props.children).toBe('+40 pts');
    expect(getByText(dayjs().format('YYYY'))).toBeTruthy();
    expect(getByText(dayjs().subtract(11, 'month').format('YYYY'))).toBeTruthy();
  });

  it('opens the assessment timeline with the selected range', () => {
    const onOpenAssessmentTimeline = jest.fn();
    const { getByTestId } = render(
      <VitalityScoreOverTime
        logs={[createVitalityLog(0, 8)]}
        onOpenAssessmentTimeline={onOpenAssessmentTimeline}
      />,
    );

    fireEvent.press(getByTestId('trends-vitality-summary-button'));
    expect(onOpenAssessmentTimeline).toHaveBeenCalledWith('year');

    fireEvent.press(getByTestId('trends-range-dropdown'));
    fireEvent.press(getByTestId('trends-range-3m'));
    fireEvent.press(getByTestId('trends-vitality-summary-button'));
    expect(onOpenAssessmentTimeline).toHaveBeenLastCalledWith('3m');
  });

  it('switches to the domain breakdown view from the title dropdown', () => {
    const { getAllByText, getByTestId, getByText, queryByTestId } = render(
      <VitalityScoreOverTime
        logs={[createVitalityLog(0, 8), createVitalityLog(35, 6)]}
        onOpenAssessmentTimeline={jest.fn()}
      />,
    );

    expect(getByText('Your V-Number™ Over Time')).toBeTruthy();

    fireEvent.press(getByTestId('trends-view-dropdown'));
    fireEvent.press(getByTestId('trends-view-breakdown'));

    expect(getByText('Domain Breakdown History')).toBeTruthy();
    expect(getAllByText('Sexual').length).toBeGreaterThan(0);
    expect(getAllByText('Mental').length).toBeGreaterThan(0);
    expect(getAllByText('Physical').length).toBeGreaterThan(0);
    expect(getByText('Latest Assessment')).toBeTruthy();
    expect(queryByTestId('trends-vitality-assessment-count')).toBeNull();
    expect(queryByTestId('trends-vitality-summary-button')).toBeNull();
  });

  it('switches to the habits view and surfaces the four lifestyle cards', () => {
    const habitLog = (offsetDays: number, overrides: Partial<HormoneLog>) => {
      const dateTaken = dayjs()
        .subtract(offsetDays, 'day')
        .hour(9)
        .toISOString();
      return createLog({ logType: 'vitality', dateTaken, createdAt: dateTaken, ...overrides });
    };

    const { getByTestId, getByText, queryByTestId } = render(
      <VitalityScoreOverTime
        logs={[
          createVitalityLog(0, 8),
          habitLog(1, { sleepHours: 8, stressLevel: 4, hydrationOz: 90, exerciseDurationMinutes: 45 }),
          habitLog(2, { sleepHours: 6, stressLevel: 6, hydrationOz: 40, exerciseDurationMinutes: 15 }),
        ]}
        onOpenAssessmentTimeline={jest.fn()}
      />,
    );

    fireEvent.press(getByTestId('trends-view-dropdown'));
    fireEvent.press(getByTestId('trends-view-habits'));

    expect(getByTestId('trends-habits-dashboard')).toBeTruthy();
    expect(getByTestId('trends-habit-card-sleepHours')).toBeTruthy();
    expect(getByTestId('trends-habit-card-stressLevel')).toBeTruthy();
    expect(getByTestId('trends-habit-card-hydrationOz')).toBeTruthy();
    expect(getByTestId('trends-habit-card-exerciseDurationMinutes')).toBeTruthy();

    // The score chart and its assessment meta belong to the score view only.
    expect(queryByTestId('trends-vitality-score-chart')).toBeNull();
    expect(queryByTestId('trends-vitality-assessment-count')).toBeNull();

    // Habits carry their own 7d/30d window rather than the score ranges.
    fireEvent.press(getByTestId('trends-range-dropdown'));
    fireEvent.press(getByTestId('trends-range-month'));
    expect(getByText('Weekly averages · Last 30 days')).toBeTruthy();
  });

  it('keeps a separate range per trend view', () => {
    const { getByTestId, getByText } = render(
      <VitalityScoreOverTime
        logs={[createVitalityLog(0, 8)]}
        onOpenAssessmentTimeline={jest.fn()}
      />,
    );

    fireEvent.press(getByTestId('trends-range-dropdown'));
    fireEvent.press(getByTestId('trends-range-3m'));

    fireEvent.press(getByTestId('trends-view-dropdown'));
    fireEvent.press(getByTestId('trends-view-habits'));
    expect(getByText('Last 7 Days')).toBeTruthy();

    fireEvent.press(getByTestId('trends-view-dropdown'));
    fireEvent.press(getByTestId('trends-view-score'));
    expect(getByText('Last 3 Months')).toBeTruthy();
  });

  it('shows an empty note and disables the timeline link without assessments', () => {
    const onOpenAssessmentTimeline = jest.fn();
    const { getByTestId, getByText } = render(
      <VitalityScoreOverTime
        logs={[]}
        onOpenAssessmentTimeline={onOpenAssessmentTimeline}
      />,
    );

    expect(
      getByText('No completed assessments yet for this range.'),
    ).toBeTruthy();
    fireEvent.press(getByTestId('trends-vitality-summary-button'));
    expect(onOpenAssessmentTimeline).not.toHaveBeenCalled();
  });
});
