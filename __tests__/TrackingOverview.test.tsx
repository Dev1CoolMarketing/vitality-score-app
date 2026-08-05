import { fireEvent, render } from '@testing-library/react-native';
import dayjs from 'dayjs';
import { View as MockView } from 'react-native';

import LabEntrySheet from '@/components/tracking/LabEntrySheet';
import TrackingOverview from '@/components/tracking/TrackingOverview';
import VitalityAssessmentSummaryContent from '@/components/tracking/VitalityAssessmentSummaryContent';
import type { VitalityTrackingPreferences } from '@/lib/api/customers';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildVitalityAssessmentTimelineData,
  buildTrendSeries,
  buildQuickDosePrefill,
  buildVitalityScoreTrendData,
  buildVitalityRollingDefaults,
  buildWeeklyAverageCards,
  getSharedRangeSpanLabel,
  getVitalityScoreDeltaLast90Days,
} from '@/lib/trackingOverview';

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children: any }) => (
    <MockView>{children}</MockView>
  ),
}));

jest.mock('react-native-gifted-charts', () => ({
  LineChart: (props: any) => <MockView {...props} />,
}));

jest.mock('react-native-ui-datepicker', () => 'DatePicker');

const defaultPreferences: VitalityTrackingPreferences = {
  includeExercise: false,
  includeSleep: false,
  includeStress: false,
  includeTestosterone: false,
  includeWeight: false,
};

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

const createVitalityLogAt = (dateTaken: string, value: number) =>
  createLog({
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

describe('Tracking Overview redesign', () => {
  beforeEach(() => {
    logCounter = 0;
  });

  it('pre-fills quick dose from the latest saved amount', () => {
    const logs = [
      createLog({
        dateTaken: dayjs().subtract(4, 'day').toISOString(),
        doseMg: 80,
        formFactor: 'gel',
      }),
      createLog({
        dateTaken: dayjs().subtract(1, 'day').toISOString(),
        doseMg: 120,
        formFactor: 'injection',
      }),
    ];
    const prefill = buildQuickDosePrefill(logs);

    expect(prefill).toEqual(
      expect.objectContaining({
        amount: '120',
        formFactor: 'injection',
        summaryLabel: 'Injection · 120 mL',
      }),
    );
    expect(prefill?.accessibilityLabel).toContain('Injection · 120 mL');
  });

  it('pre-fills quick vitality with rolling averages from recent entries', () => {
    const defaults = buildVitalityRollingDefaults(
      [createVitalityLog(0, 7), createVitalityLog(1, 7), createVitalityLog(2, 7)],
      dayjs(),
    );
    expect(defaults.values).toEqual(
      expect.objectContaining({
        energyLevels: 7,
        moodStability: 7,
        sleepQuality: 7,
      }),
    );
  });

  it('ignores vitality entries outside the rolling seven-day window', () => {
    const defaults = buildVitalityRollingDefaults(
      [createVitalityLog(10, 9)],
      dayjs(),
    );
    expect(defaults.values.energyLevels).toBe(5);
    expect(defaults.values.moodStability).toBe(5);
  });

  it('defaults to domain breakdown history with shared 3M/6M/12M controls', () => {
    const logs = [
      createVitalityLog(0, 7),
      createVitalityLog(1, 6),
      createVitalityLog(2, 8),
      createVitalityLog(3, 7),
      createLog({
        dateTaken: dayjs().subtract(2, 'day').toISOString(),
        testosteroneLevel: 720,
        estradiolLevel: 34,
      }),
    ];
    const { getAllByText, getByTestId, getByText, queryByTestId, queryByText } = render(
      <TrackingOverview
        logs={logs}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    expect(getByText('Domain Breakdown History')).toBeTruthy();
    expect(queryByTestId('tracking-line-chart-vitality')).toBeNull();
    expect(queryByTestId('tracking-line-chart-levels')).toBeNull();
    expect(queryByTestId('tracking-area-chart-vitality')).toBeNull();
    expect(queryByText('Hormone Levels')).toBeNull();
    expect(queryByText('Trends')).toBeNull();
    expect(getByText('Latest Assessment')).toBeTruthy();

    // Legend uses the short domain names in one row above the chart.
    expect(getAllByText('Sexual').length).toBeGreaterThan(0);
    expect(getAllByText('Mental').length).toBeGreaterThan(0);
    expect(getAllByText('Physical').length).toBeGreaterThan(0);

    // Default range is 12M → twelve monthly buckets.
    const breakdownChart = getByTestId('tracking-line-chart-breakdown');
    expect(breakdownChart.props.dataSet).toHaveLength(3);
    expect(breakdownChart.props.dataSet[0].data).toHaveLength(12);
    expect(breakdownChart.props.initialSpacing).toBe(4);
    expect(breakdownChart.props.mostNegativeValue).toBe(0);

    // The range selector exposes only 3M / 6M / 12M.
    fireEvent.press(getByTestId('trends-view-dropdown'));
    expect(getByTestId('trends-view-breakdown').props.accessibilityState).toEqual({
      selected: true,
    });
    expect(getByTestId('trends-view-vitality').props.accessibilityState).toEqual({
      selected: false,
    });

    fireEvent.press(getByTestId('trends-range-dropdown'));
    expect(getByTestId('trends-range-3m')).toBeTruthy();
    expect(getByTestId('trends-range-6m')).toBeTruthy();
    expect(getByTestId('trends-range-year')).toBeTruthy();
    expect(queryByTestId('trends-range-week')).toBeNull();
    expect(getByTestId('trends-range-span-label').props.children).toMatch(
      /^[A-Z][a-z]{2} \d{4} – [A-Z][a-z]{2} \d{4}$/,
    );
    fireEvent.press(getByTestId('trends-range-3m'));

    const quarterChart = getByTestId('tracking-line-chart-breakdown');
    expect(quarterChart.props.dataSet[0].data).toHaveLength(3);
  });

  it('switches to vitality score over time and hides latest assessment', () => {
    const latest = createVitalityLog(0, 8);
    const comparison = createVitalityLog(95, 4);
    const middle = createVitalityLog(35, 6);
    const { getByTestId, queryByText } = render(
      <TrackingOverview
        logs={[latest, comparison, middle]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    fireEvent.press(getByTestId('trends-view-dropdown'));
    expect(getByTestId('trends-view-breakdown')).toBeTruthy();
    expect(getByTestId('trends-view-vitality')).toBeTruthy();
    fireEvent.press(getByTestId('trends-view-vitality'));

    expect(queryByText('Latest Assessment')).toBeNull();
    expect(getByTestId('tracking-area-chart-vitality')).toBeTruthy();
    expect(getByTestId('trends-vitality-assessment-count').props.children).toBe(3);
    expect(getByTestId('trends-vitality-span-label').props.children).toMatch(
      /^[A-Z][a-z]{2} \d{4} – [A-Z][a-z]{2} \d{4}$/,
    );
    expect(getByTestId('trends-vitality-90d-delta').props.children).toBe('+40');

    const vitalityChart = getByTestId('tracking-area-chart-vitality');
    expect(vitalityChart.props.areaChart).toBe(true);
    expect(vitalityChart.props.color).toBe('#16A34A');
    expect(vitalityChart.props.startFillColor).toBe('#BBF7D0');
    expect(vitalityChart.props.endFillColor).toBe('#DCFCE7');
    expect(vitalityChart.props.startOpacity).toBe(0.28);
    expect(vitalityChart.props.endOpacity).toBe(0.03);
    expect(vitalityChart.props.curved).toBe(false);
    expect(vitalityChart.props.data).toHaveLength(12);
  });

  it('builds vitality timeline insights with trajectory, signal strength, and balance', () => {
    const baseDate = dayjs('2026-07-15T12:00:00.000Z');
    const logs = [
      createLog({
        dateTaken: '2026-07-10T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 8,
        morningErections: 8,
        libido: 7,
        sexualThoughts: 7,
        energyLevels: 7,
        moodStability: 7,
        concentrationSharpness: 7,
        strengthEndurance: 4,
        bodyComposition: 5,
        sleepQuality: 4,
      }),
      createLog({
        dateTaken: '2026-06-10T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 7,
        morningErections: 7,
        libido: 7,
        sexualThoughts: 7,
        energyLevels: 7,
        moodStability: 7,
        concentrationSharpness: 7,
        strengthEndurance: 7,
        bodyComposition: 7,
        sleepQuality: 7,
      }),
      createLog({
        dateTaken: '2026-05-12T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 6,
        morningErections: 6,
        libido: 6,
        sexualThoughts: 6,
        energyLevels: 6,
        moodStability: 6,
        concentrationSharpness: 6,
        strengthEndurance: 6,
        bodyComposition: 6,
        sleepQuality: 6,
      }),
      createLog({
        dateTaken: '2026-04-16T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 5,
        morningErections: 5,
        libido: 5,
        sexualThoughts: 5,
        energyLevels: 5,
        moodStability: 5,
        concentrationSharpness: 5,
        strengthEndurance: 5,
        bodyComposition: 5,
        sleepQuality: 5,
      }),
    ];

    const timelineData = buildVitalityAssessmentTimelineData(logs, 'year', baseDate);

    expect(timelineData.trajectory.label).toBe('Improving');
    expect(timelineData.trajectory.detail).toBe('+14 pts vs last 90 days');
    expect(timelineData.priorityArea.label).toBe('Physical Vitality');
    expect(timelineData.priorityArea.detail).toBe('3 components below 6/10.');
    expect(timelineData.signalStrength.label).toBe('Strong signal');
    expect(timelineData.signalStrength.detail).toBe(
      '4 completed assessments across 3 of 3 months.',
    );
    expect(timelineData.crossDomainConsistency.label).toBe('Uneven');
    expect(timelineData.crossDomainConsistency.detail).toBe(
      '3.2-point spread across domains.',
    );
    expect(timelineData.entries).toHaveLength(4);
    expect(timelineData.entries[0]).toEqual(
      expect.objectContaining({
        score: 64,
        deltaFromPrevious: -6,
        bandLabel: 'Mildly depleted',
      }),
    );
  });

  it('renders the vitality assessment summary content for generic user guidance', () => {
    const latestDate = dayjs().subtract(5, 'day').hour(12).toISOString();
    const priorOneDate = dayjs().subtract(35, 'day').hour(12).toISOString();
    const priorTwoDate = dayjs().subtract(64, 'day').hour(12).toISOString();
    const priorThreeDate = dayjs().subtract(90, 'day').hour(12).toISOString();
    const logs = [
      createLog({
        id: 'latest-vitality',
        dateTaken: latestDate,
        logType: 'vitality',
        erectionStrength: 8,
        morningErections: 8,
        libido: 7,
        sexualThoughts: 7,
        energyLevels: 7,
        moodStability: 7,
        concentrationSharpness: 7,
        strengthEndurance: 4,
        bodyComposition: 5,
        sleepQuality: 4,
      }),
      createLog({
        id: 'prior-1',
        dateTaken: priorOneDate,
        logType: 'vitality',
        erectionStrength: 7,
        morningErections: 7,
        libido: 7,
        sexualThoughts: 7,
        energyLevels: 7,
        moodStability: 7,
        concentrationSharpness: 7,
        strengthEndurance: 7,
        bodyComposition: 7,
        sleepQuality: 7,
      }),
      createLog({
        id: 'prior-2',
        dateTaken: priorTwoDate,
        logType: 'vitality',
        erectionStrength: 6,
        morningErections: 6,
        libido: 6,
        sexualThoughts: 6,
        energyLevels: 6,
        moodStability: 6,
        concentrationSharpness: 6,
        strengthEndurance: 6,
        bodyComposition: 6,
        sleepQuality: 6,
      }),
      createLog({
        id: 'prior-3',
        dateTaken: priorThreeDate,
        logType: 'vitality',
        erectionStrength: 5,
        morningErections: 5,
        libido: 5,
        sexualThoughts: 5,
        energyLevels: 5,
        moodStability: 5,
        concentrationSharpness: 5,
        strengthEndurance: 5,
        bodyComposition: 5,
        sleepQuality: 5,
      }),
    ];
    const { getByTestId, queryByTestId } = render(
      <VitalityAssessmentSummaryContent
        logs={logs}
        range="year"
        testIDPrefix="assessment-summary"
      />,
    );

    expect(getByTestId('assessment-summary-trajectory-label').props.children).toBe(
      'Improving',
    );
    expect(getByTestId('assessment-summary-priority-label').props.children).toBe(
      'Physical Vitality',
    );
    expect(getByTestId('assessment-summary-signal-label').props.children).toBe(
      'Strong signal',
    );
    expect(getByTestId('assessment-summary-signal-detail').props.children).toBe(
      '4 completed assessments across 3 of 3 months.',
    );
    expect(queryByTestId('assessment-summary-balance-label')).toBeNull();
  });

  it('opens the assessment summary route from vitality view with the selected range', () => {
    const onOpenAssessmentSummary = jest.fn();
    const { getByTestId } = render(
      <TrackingOverview
        logs={[createVitalityLog(0, 8), createVitalityLog(35, 6), createVitalityLog(95, 4)]}
        onEditDoseLog={jest.fn()}
        onOpenAssessmentSummary={onOpenAssessmentSummary}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    fireEvent.press(getByTestId('trends-view-dropdown'));
    fireEvent.press(getByTestId('trends-view-vitality'));
    fireEvent.press(getByTestId('trends-range-dropdown'));
    fireEvent.press(getByTestId('trends-range-6m'));
    fireEvent.press(getByTestId('trends-vitality-summary-button'));

    expect(onOpenAssessmentSummary).toHaveBeenCalledWith('6m');
  });

  it('shows the latest assessment with domain bars and can filter before picking an older one', () => {
    const latest = createVitalityLogAt('2026-07-15T12:00:00.000Z', 8);
    const recent = createVitalityLogAt('2026-06-12T12:00:00.000Z', 6);
    const older = createVitalityLogAt('2025-12-07T12:00:00.000Z', 4);
    const { getAllByText, getByTestId, getByText, queryByTestId, queryByText } = render(
      <TrackingOverview
        logs={[latest, recent, older]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    expect(getByText('Latest Assessment')).toBeTruthy();
    expect(getByText(dayjs(latest.dateTaken).format('MMM D, YYYY'))).toBeTruthy();
    expect(getByTestId('trends-assessment-sexualVitalityScore-progress')).toBeTruthy();
    expect(getByTestId('trends-assessment-mentalVitalityScore-progress')).toBeTruthy();
    expect(getByTestId('trends-assessment-physicalVitalityScore-progress')).toBeTruthy();
    expect(getByTestId('trends-assessment-sexualVitalityScore-delta-value').props.children).toBe(
      '8',
    );
    expect(getByTestId('trends-assessment-mentalVitalityScore-delta-value').props.children).toBe(
      '6',
    );
    expect(getByTestId('trends-assessment-physicalVitalityScore-delta-value').props.children).toBe(
      '6',
    );

    fireEvent.press(getByTestId('trends-assessment-picker'));
    expect(getByTestId('trends-assessment-filter-all')).toBeTruthy();
    expect(getByTestId('trends-assessment-filter-3m')).toBeTruthy();
    expect(getByTestId('trends-assessment-date-filter-month')).toBeTruthy();
    expect(getByTestId('trends-assessment-date-filter-day')).toBeTruthy();
    expect(getByTestId('trends-assessment-date-filter-year')).toBeTruthy();
    expect(getByTestId(`trends-assessment-option-${older.id}`)).toBeTruthy();

    fireEvent.press(getByTestId('trends-assessment-filter-3m'));
    expect(getByTestId(`trends-assessment-option-${recent.id}`)).toBeTruthy();
    expect(queryByTestId(`trends-assessment-option-${older.id}`)).toBeNull();

    fireEvent.press(getByTestId('trends-assessment-filter-all'));
    fireEvent.press(getByTestId('trends-assessment-date-filter-year'));
    fireEvent.press(getByTestId('trends-assessment-date-option-year-2025'));
    expect(getByTestId(`trends-assessment-option-${older.id}`)).toBeTruthy();
    expect(queryByTestId(`trends-assessment-option-${latest.id}`)).toBeNull();

    fireEvent.press(getByTestId('trends-assessment-date-filter-year'));
    fireEvent.press(getByTestId('trends-assessment-date-option-year-any'));
    fireEvent.press(getByTestId('trends-assessment-date-filter-month'));
    fireEvent.press(getByTestId('trends-assessment-date-option-month-11'));
    expect(getByTestId(`trends-assessment-option-${older.id}`)).toBeTruthy();
    expect(queryByTestId(`trends-assessment-option-${recent.id}`)).toBeNull();

    fireEvent.press(getByTestId('trends-assessment-date-filter-day'));
    fireEvent.press(getByTestId('trends-assessment-date-option-day-7'));
    fireEvent.press(getByTestId(`trends-assessment-option-${older.id}`));

    expect(getByText('Assessment')).toBeTruthy();
    expect(getByText(dayjs(older.dateTaken).format('MMM D, YYYY'))).toBeTruthy();
    expect(queryByTestId('trends-assessment-sexualVitalityScore-delta-value')).toBeNull();
    expect(queryByTestId('trends-assessment-mentalVitalityScore-delta-value')).toBeNull();
  });

  it('builds vitality score, breakdown, and level trends with the requested aggregation', () => {
    const baseDate = dayjs('2026-05-27T12:00:00.000Z');
    const logs = [
      createLog({
        dateTaken: '2026-05-02T12:00:00.000Z',
        erectionStrength: 6,
        morningErections: 6,
        libido: 6,
        sexualThoughts: 6,
        energyLevels: 8,
        concentrationSharpness: 8,
        moodStability: 8,
        strengthEndurance: 5,
        bodyComposition: 5,
        sleepQuality: 5,
      }),
      createLog({
        dateTaken: '2026-05-06T12:00:00.000Z',
        erectionStrength: 8,
        morningErections: 8,
        libido: 8,
        sexualThoughts: 8,
        energyLevels: 6,
        concentrationSharpness: 6,
        moodStability: 6,
        strengthEndurance: 7,
        bodyComposition: 7,
        sleepQuality: 7,
      }),
      createLog({
        dateTaken: '2026-05-11T12:00:00.000Z',
        erectionStrength: 4,
        morningErections: 4,
        libido: 4,
        sexualThoughts: 4,
        energyLevels: 5,
        concentrationSharpness: 5,
        moodStability: 5,
        strengthEndurance: 6,
        bodyComposition: 6,
        sleepQuality: 6,
      }),
      createLog({
        dateTaken: '2026-03-08T12:00:00.000Z',
        testosteroneLevel: 610,
        estradiolLevel: 25,
      }),
      createLog({
        dateTaken: '2026-04-14T12:00:00.000Z',
        testosteroneLevel: 680,
        estradiolLevel: 31,
      }),
      createLog({
        dateTaken: '2026-05-20T12:00:00.000Z',
        testosteroneLevel: 720,
        estradiolLevel: 34,
      }),
    ];

    const vitalityWeekSeries = buildTrendSeries(logs, 'week', 'vitality', baseDate);
    const weekSeries = buildTrendSeries(logs, 'week', 'breakdown', baseDate);
    const monthSeries = buildTrendSeries(logs, 'month', 'breakdown', baseDate);
    const quarterSeries = buildTrendSeries(logs, '3m', 'levels', baseDate);
    const yearSeries = buildTrendSeries(logs, 'year', 'levels', baseDate);

    expect(vitalityWeekSeries).toHaveLength(1);
    expect(vitalityWeekSeries[0]?.label).toBe('Vitality Score');
    expect(vitalityWeekSeries[0]?.points).toHaveLength(7);
    expect(weekSeries).toHaveLength(3);
    expect(weekSeries[0]?.label).toBe('Sexual Vitality');
    expect(weekSeries[1]?.label).toBe('Mental Vitality');
    expect(weekSeries[2]?.label).toBe('Physical Vitality');
    expect(weekSeries[0]?.points).toHaveLength(7);
    expect(monthSeries[0]?.points.map((point) => point.label)).toEqual([
      'W1',
      'W2',
      'W3',
      'W4',
    ]);
    expect(monthSeries[0]?.points[0]?.value).toBe(7);
    expect(monthSeries[0]?.points[1]?.value).toBe(4);
    expect(monthSeries[1]?.points[0]?.value).toBe(7);
    expect(monthSeries[1]?.points[1]?.value).toBe(5);
    expect(monthSeries[2]?.points[0]?.value).toBe(6);
    expect(monthSeries[2]?.points[1]?.value).toBe(6);
    expect(quarterSeries[0]?.points.map((point) => point.label)).toEqual([
      'Mar',
      'Apr',
      'May',
    ]);
    expect(quarterSeries[0]?.points.map((point) => point.value)).toEqual([610, 680, 720]);
    expect(quarterSeries[1]?.points.map((point) => point.value)).toEqual([25, 31, 34]);
    expect(yearSeries[0]?.points).toHaveLength(12);
    expect(yearSeries[0]?.points.at(-1)?.value).toBe(720);
  });

  it('builds vitality score trend data with exact counts, 90-day delta, and shared range buckets', () => {
    const baseDate = dayjs('2026-07-15T12:00:00.000Z');
    const logs = [
      createLog({
        dateTaken: '2026-07-10T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 8,
        morningErections: 8,
        libido: 8,
        sexualThoughts: 8,
        energyLevels: 8,
        moodStability: 8,
        strengthEndurance: 8,
        concentrationSharpness: 8,
        bodyComposition: 8,
        sleepQuality: 8,
      }),
      createLog({
        dateTaken: '2026-06-15T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 7,
        morningErections: 7,
        libido: 7,
        sexualThoughts: 7,
        energyLevels: 7,
        moodStability: 7,
        strengthEndurance: 7,
        concentrationSharpness: 7,
        bodyComposition: 7,
        sleepQuality: 7,
      }),
      createLog({
        dateTaken: '2026-04-10T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 6,
        morningErections: 6,
        libido: 6,
        sexualThoughts: 6,
        energyLevels: 6,
        moodStability: 6,
        strengthEndurance: 6,
        concentrationSharpness: 6,
        bodyComposition: 6,
        sleepQuality: 6,
      }),
      createLog({
        dateTaken: '2026-04-13T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 5,
        morningErections: 5,
        libido: 5,
        sexualThoughts: 5,
        energyLevels: 5,
        moodStability: 5,
        strengthEndurance: 5,
        concentrationSharpness: 5,
        bodyComposition: 5,
        sleepQuality: 5,
      }),
      createLog({
        dateTaken: '2025-10-12T12:00:00.000Z',
        logType: 'vitality',
        erectionStrength: 4,
        morningErections: 4,
        libido: 4,
        sexualThoughts: 4,
        energyLevels: 4,
        moodStability: 4,
        strengthEndurance: 4,
        concentrationSharpness: 4,
        bodyComposition: 4,
        sleepQuality: 4,
      }),
    ];

    const quarterTrend = buildVitalityScoreTrendData(logs, '3m', baseDate);
    const halfYearTrend = buildVitalityScoreTrendData(logs, '6m', baseDate);
    const yearTrend = buildVitalityScoreTrendData(logs, 'year', baseDate);

    expect(quarterTrend.series.points).toHaveLength(12);
    expect(quarterTrend.assessmentCount).toBe(2);
    expect(halfYearTrend.series.points).toHaveLength(6);
    expect(halfYearTrend.assessmentCount).toBe(4);
    expect(yearTrend.series.points).toHaveLength(12);
    expect(yearTrend.assessmentCount).toBe(5);
    expect(yearTrend.spanLabel).toBe('Aug 2025 – Jul 2026');
    expect(getSharedRangeSpanLabel('year', baseDate)).toBe('Aug 2025 – Jul 2026');
    expect(yearTrend.delta90Days).toBe(20);
    expect(getVitalityScoreDeltaLast90Days(logs, baseDate)).toBe(20);
  });

  it('clamps negative trend values at zero', () => {
    const baseDate = dayjs('2026-05-27T12:00:00.000Z');
    const logs = [
      createLog({
        dateTaken: '2026-05-27T12:00:00.000Z',
        testosteroneLevel: -40,
        estradiolLevel: -5,
        erectionStrength: -2,
        morningErections: -2,
        libido: -2,
        sexualThoughts: -2,
      }),
    ];

    const levelSeries = buildTrendSeries(logs, 'week', 'levels', baseDate);
    const vitalitySeries = buildTrendSeries(logs, 'week', 'vitality', baseDate);
    const breakdownSeries = buildTrendSeries(logs, 'week', 'breakdown', baseDate);

    expect(levelSeries[0]?.points.at(-1)?.value).toBe(0);
    expect(levelSeries[1]?.points.at(-1)?.value).toBe(0);
    expect(vitalitySeries[0]?.points.at(-1)?.value).toBeUndefined();
    expect(breakdownSeries[0]?.points.at(-1)?.value).toBe(0);
  });

  it('explains single-check-in breakdown data', () => {
    const log = createVitalityLog(0, 7);
    const { getByText } = render(
      <TrackingOverview
        logs={[log]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    expect(
      getByText(
        'Your latest vitality check-in is saved. Add another entry to start seeing a clearer category breakdown trend.',
      ),
    ).toBeTruthy();
  });

  it('builds the weekly average cards in the expected fixed order', () => {
    const baseDate = dayjs('2026-05-13T12:00:00.000Z');
    const logs = [
      createLog({
        dateTaken: baseDate.subtract(1, 'day').toISOString(),
        testosteroneLevel: 720,
        estradiolLevel: 34,
        moodStability: 7,
      }),
      createLog({
        dateTaken: baseDate.subtract(8, 'day').toISOString(),
        testosteroneLevel: 640,
        estradiolLevel: 29,
        moodStability: 5,
      }),
    ];

    const cards = buildWeeklyAverageCards(logs, baseDate);

    expect(cards.map((card) => card.key)).toEqual(['testosterone', 'estradiol', 'mood']);
  });

  it('shows the last reading anchor in lab entry only when one exists', () => {
    const props = {
      birthYear: 1988,
      enabledHormones: ['testosterone'] as const,
      initialHormone: 'testosterone' as const,
      onClose: jest.fn(),
      onSave: jest.fn(),
      visible: true,
    };

    const withLastReading = render(
      <LabEntrySheet
        {...props}
        lastReadings={{
          testosterone: {
            dateTaken: dayjs().subtract(14, 'day').toISOString(),
            testType: 'Total',
            unit: 'ng/dL',
            value: 650,
          },
        }}
      />,
    );

    expect(withLastReading.getByText('Last reading')).toBeTruthy();
    expect(withLastReading.getByText('650 ng/dL')).toBeTruthy();
    withLastReading.unmount();

    const withoutLastReading = render(
      <LabEntrySheet
        {...props}
        lastReadings={{}}
      />,
    );

    expect(withoutLastReading.queryByText('Last reading')).toBeNull();
  });

  it('shows reference range suggestions as a hint without auto-filling the fields', () => {
    const { getByPlaceholderText, getByTestId, getByText } = render(
      <LabEntrySheet
        birthYear={1988}
        enabledHormones={['testosterone']}
        initialHormone="testosterone"
        lastReadings={{}}
        onClose={jest.fn()}
        onSave={jest.fn()}
        visible
      />,
    );

    fireEvent.press(getByTestId('lab-entry-toggle-range'));

    expect(getByText(/Suggested: 240.*950 ng\/dL/i)).toBeTruthy();
    expect(getByPlaceholderText('240').props.value).toBe('');
    expect(getByPlaceholderText('950').props.value).toBe('');
  });

  it('does not render the hormone section in tracking overview after moving it to Home', () => {
    const { queryByText } = render(
      <TrackingOverview
        logs={[
          createLog({
            dateTaken: dayjs().subtract(1, 'day').toISOString(),
            testosteroneLevel: 650,
            hormoneTestType: 'Total',
            hormoneUnit: 'ng/dL',
          }),
        ]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="logs"
      />,
    );

    expect(queryByText('Hormone levels')).toBeNull();
    expect(queryByText('Last Total Testosterone')).toBeNull();
  });

  it('renders the empty trends note and recent activity state', () => {
    const trendsView = render(
      <TrackingOverview
        logs={[]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="trends"
      />,
    );

    expect(
      trendsView.getByText('No vitality breakdown entries yet for this range.'),
    ).toBeTruthy();

    const logsView = render(
      <TrackingOverview
        logs={[]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="logs"
      />,
    );
    expect(logsView.getByText('Nothing logged yet')).toBeTruthy();
    expect(
      logsView.queryByText('No vitality breakdown entries yet for this range.'),
    ).toBeNull();
  });

  it('shows a dose summary in recent activity details and can route into editing', () => {
    const onEditDoseLog = jest.fn();
    const log = createLog({
      dateTaken: dayjs().subtract(1, 'day').toISOString(),
      doseMg: 120,
      formFactor: 'injection',
      testosteroneLevel: 720,
      estradiolLevel: 34,
      moodScore: 4,
      moodNotes: 'Felt steady all afternoon.',
    });

    const { getAllByText, getByTestId, getByText } = render(
      <TrackingOverview
        logs={[log]}
        onEditDoseLog={onEditDoseLog}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="logs"
      />,
    );

    fireEvent.press(getByTestId(`recent-activity-row-${log.id}`));

    expect(getByText('Dose summary')).toBeTruthy();
    expect(getAllByText('Injection · 120 mL')).toHaveLength(2);
    expect(getByText('Method')).toBeTruthy();
    expect(getAllByText('Dose').length).toBeGreaterThan(0);

    fireEvent.press(getByTestId('activity-detail-edit-dose'));

    expect(onEditDoseLog).toHaveBeenCalledWith(expect.objectContaining({ id: log.id }));
  });

  it('shows the dashboard-style vitality summary in a detail modal', () => {
    const log = createVitalityLog(0, 7);
    const { getAllByText, getByTestId, getByText, queryByTestId } = render(
      <TrackingOverview
        logs={[log]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
        variant="logs"
      />,
    );

    fireEvent.press(getByTestId(`recent-activity-row-${log.id}`));

    expect(getByText('Vitality check-in')).toBeTruthy();
    expect(getByTestId('vitality-hero-rings')).toBeTruthy();
    expect(getByTestId('vitality-hero-share')).toBeTruthy();
    expect(getByTestId('vitality-hero-page-overview-bars')).toBeTruthy();
    expect(getByText('V-Number™')).toBeTruthy();
    expect(getAllByText('Sexual Vitality').length).toBeGreaterThan(0);
    expect(getAllByText('Mental Vitality').length).toBeGreaterThan(0);
    expect(getAllByText('Physical Vitality').length).toBeGreaterThan(0);
    expect(getAllByText('Erection Strength').length).toBeGreaterThan(0);
    expect(queryByTestId('vitality-hero-update')).toBeNull();
  });
});
