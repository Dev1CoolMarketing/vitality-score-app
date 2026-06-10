import { fireEvent, render } from '@testing-library/react-native';
import dayjs from 'dayjs';
import { View as MockView } from 'react-native';

import LabEntrySheet from '@/components/tracking/LabEntrySheet';
import TrackingOverview from '@/components/tracking/TrackingOverview';
import type { VitalityTrackingPreferences } from '@/lib/api/customers';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildTrendSeries,
  buildQuickDosePrefill,
  buildVitalityRollingDefaults,
  buildWeeklyAverageCards,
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

  it('switches between vitality score, breakdown, and levels trend views', () => {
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
    const { getByTestId } = render(
      <TrackingOverview
        logs={logs}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    const vitalityChart = getByTestId('tracking-line-chart-vitality');
    expect(vitalityChart.props.data).toHaveLength(7);
    expect(vitalityChart.props.initialSpacing).toBe(10);
    expect(vitalityChart.props.maxValue).toBe(100);
    expect(vitalityChart.props.mostNegativeValue).toBe(0);

    fireEvent.press(getByTestId('tracking-trend-view-breakdown'));

    const breakdownChart = getByTestId('tracking-line-chart-breakdown');
    expect(breakdownChart.props.dataSet).toHaveLength(3);
    expect(breakdownChart.props.dataSet[0].data).toHaveLength(7);
    expect(breakdownChart.props.initialSpacing).toBe(10);
    expect(breakdownChart.props.mostNegativeValue).toBe(0);

    fireEvent.press(getByTestId('tracking-trend-view-levels'));

    const testosteroneChart = getByTestId('tracking-line-chart-levels');

    expect(testosteroneChart.props.data).toHaveLength(7);
    expect(testosteroneChart.props.initialSpacing).toBe(10);
    expect(testosteroneChart.props.mostNegativeValue).toBe(0);
    expect(testosteroneChart.props.secondaryData).toBeUndefined();
    expect(testosteroneChart.props.secondaryYAxis).toBeUndefined();
    expect(testosteroneChart.props.maxValue).toBeGreaterThan(100);

    fireEvent.press(getByTestId('tracking-level-metric-dropdown'));
    fireEvent.press(getByTestId('tracking-level-metric-estradiolLevel'));

    const estradiolChart = getByTestId('tracking-line-chart-levels');

    expect(estradiolChart.props.data).toHaveLength(7);
    expect(estradiolChart.props.secondaryData).toBeUndefined();
    expect(estradiolChart.props.maxValue).toBeLessThan(200);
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
    expect(weekSeries[0]?.label).toBe('Sexual Score');
    expect(weekSeries[1]?.label).toBe('Mental Score');
    expect(weekSeries[2]?.label).toBe('Physical Score');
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

  it('explains single-check-in vitality score, breakdown, and empty levels data', () => {
    const log = createVitalityLog(0, 7);
    const { getByTestId, getByText, queryByText } = render(
      <TrackingOverview
        logs={[log]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    expect(
      getByText(
        'Your latest vitality check-in is saved. Add another entry to start seeing a clearer total score trend.',
      ),
    ).toBeTruthy();
    expect(
      queryByText(
        'Levels only use saved testosterone and estradiol readings. Vitality scores do not affect this tab.',
      ),
    ).toBeNull();

    fireEvent.press(getByTestId('tracking-trend-view-breakdown'));

    expect(
      getByText(
        'Your latest vitality check-in is saved. Add another entry to start seeing a clearer category breakdown trend.',
      ),
    ).toBeTruthy();

    fireEvent.press(getByTestId('tracking-trend-view-levels'));

    expect(
      getByText('No testosterone readings yet for this range.'),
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

  it('hides the hormone section when no hormone tracking is enabled', () => {
    const { queryByText } = render(
      <TrackingOverview
        logs={[createVitalityLog(0, 7), createVitalityLog(1, 6), createVitalityLog(2, 8)]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    expect(queryByText('Hormone levels')).toBeNull();
  });

  it('renders the empty trends note and recent activity state', () => {
    const { getByTestId, getByText } = render(
      <TrackingOverview
        logs={[]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    expect(getByText('No vitality score entries yet for this range.')).toBeTruthy();

    fireEvent.press(getByTestId('tracking-trend-view-breakdown'));

    expect(getByText('No vitality breakdown entries yet for this range.')).toBeTruthy();
    expect(getByText('Nothing logged yet')).toBeTruthy();
  });

  it('renders the hormone levels section as a centered recap without a dose edit action', () => {
    const logs = [
      createLog({
        dateTaken: dayjs().subtract(1, 'day').toISOString(),
        doseMg: 120,
        formFactor: 'injection',
        testosteroneLevel: 720,
        referenceRangeLow: 300,
        referenceRangeHigh: 1000,
      }),
    ];
    const { getByText, queryByLabelText, queryByTestId, queryByText } = render(
      <TrackingOverview
        logs={logs}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    expect(getByText('Hormone levels')).toHaveStyle({ textAlign: 'center' });
    expect(queryByText('+ Add reading')).toBeNull();
    expect(queryByLabelText('Add hormone reading')).toBeNull();

    fireEvent.press(getByText('Testosterone'));

    expect(getByText('Hormone reading')).toBeTruthy();
    expect(queryByTestId('activity-detail-edit-dose')).toBeNull();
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
      />,
    );

    fireEvent.press(getByTestId(`recent-activity-row-${log.id}`));

    expect(getByText('Dose summary')).toBeTruthy();
    expect(getAllByText('Injection · 120 mL')).toHaveLength(2);
    expect(getByText('Method')).toBeTruthy();
    expect(getByText('Dose')).toBeTruthy();

    fireEvent.press(getByTestId('activity-detail-edit-dose'));

    expect(onEditDoseLog).toHaveBeenCalledWith(expect.objectContaining({ id: log.id }));
  });

  it('shows vitality score breakdown sections in a detail modal', () => {
    const log = createVitalityLog(0, 7);
    const { getAllByText, getByTestId, getByText, queryByTestId } = render(
      <TrackingOverview
        logs={[log]}
        onEditDoseLog={jest.fn()}
        onOpenFullDoseFlow={jest.fn()}
        onOpenFullVitalityFlow={jest.fn()}
        preferences={defaultPreferences}
      />,
    );

    fireEvent.press(getByTestId(`recent-activity-row-${log.id}`));

    expect(getByText('Vitality check-in')).toBeTruthy();
    expect(getByTestId('activity-detail-vitality-rings')).toBeTruthy();
    expect(getAllByText('Sexual Score').length).toBeGreaterThan(0);
    expect(getAllByText('Mental Score').length).toBeGreaterThan(0);
    expect(getAllByText('Physical Score').length).toBeGreaterThan(0);
    expect(getByText('Avg 7.0/10 · 4 metrics')).toBeTruthy();
    expect(getAllByText('Avg 7.0/10 · 3 metrics')).toHaveLength(2);
    expect(queryByTestId('activity-detail-vitality-row-erectionStrength')).toBeNull();

    fireEvent.press(
      getByTestId('activity-detail-vitality-section-sexual-health'),
    );

    expect(getByTestId('activity-detail-vitality-row-erectionStrength')).toBeTruthy();
    expect(getAllByText('Sexual Score').length).toBeGreaterThan(1);
    expect(getByText('Erection Strength')).toBeTruthy();
    expect(getByText(/Hard and Lasting/i)).toBeTruthy();
  });
});
