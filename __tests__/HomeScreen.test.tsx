import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import dayjs from 'dayjs';

import HomeScreen from '@/app/(tabs)/index';
import { useAuth } from '@/hooks/useAuth';
import { hormoneLogsApi, type HormoneLog } from '@/lib/api/hormoneLogs';

jest.mock('@/hooks/useAuth');
jest.mock('@/lib/api/hormoneLogs', () => ({
  hormoneLogsApi: { listMineAll: jest.fn() },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/(tabs)',
  useLocalSearchParams: () => ({}),
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockListMineAll = hormoneLogsApi.listMineAll as jest.MockedFunction<
  typeof hormoneLogsApi.listMineAll
>;

/**
 * Fixture timestamps are relative to now and asserted through the same dayjs
 * value the screen formats, so these tests don't depend on the runner's clock
 * or timezone. `buildCompletedVitalityAssessments` drops future-dated logs, so
 * everything has to stay in the past.
 */
const hoursAgo = (hours: number) =>
  dayjs().subtract(hours, 'hour').second(0).millisecond(0);

const savedAtLabel = (moment: dayjs.Dayjs) =>
  moment.format('MMM D, YYYY [at] h:mm A');

const baseLog = (takenAt: dayjs.Dayjs, overrides: Partial<HormoneLog>): HormoneLog => ({
  id: 'log',
  logType: 'vitality',
  testosteroneLevel: null,
  estradiolLevel: null,
  doseMg: null,
  formFactor: null,
  dateTaken: takenAt.toISOString(),
  moodScore: null,
  moodNotes: null,
  createdAt: takenAt.toISOString(),
  ...overrides,
});

/** All ten metrics rated — the only shape that produces a V-Number. */
const completedAssessment = (takenAt: dayjs.Dayjs, overrides: Partial<HormoneLog>) =>
  baseLog(takenAt, {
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
    ...overrides,
  });

let queryClient: QueryClient | null = null;

const renderHome = () => {
  // gcTime 0 + an afterEach clear: the default 5-minute cache timer keeps the
  // Jest worker alive past the run otherwise.
  queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 0, retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <HomeScreen />
    </QueryClientProvider>,
  );
};

describe('Home screen vitality hero', () => {
  beforeEach(() => {
    mockListMineAll.mockReset();
    mockUseAuth.mockReturnValue({
      status: 'authenticated',
      accessToken: 'token',
      refreshCustomerData: jest.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof useAuth>);
  });

  afterEach(() => {
    queryClient?.clear();
    queryClient = null;
  });

  it('keeps showing the latest completed assessment when a newer entry has no ratings', async () => {
    // The daily check-in (hydration, sleep, stress) saves a `vitality` log with
    // no ratings. It must not knock the hero back to its empty state.
    const assessedAt = hoursAgo(72);
    mockListMineAll.mockResolvedValue([
      baseLog(hoursAgo(2), {
        id: 'lifestyle-today',
        hydrationOz: 32,
        sleepHours: 7,
      }),
      completedAssessment(assessedAt, { id: 'assessment' }),
    ]);

    const { getByText, queryByTestId } = renderHome();

    await waitFor(() => {
      expect(getByText(savedAtLabel(assessedAt))).toBeTruthy();
    });
    expect(queryByTestId('vitality-hero-start')).toBeNull();
  });

  it('shows the newest assessment when several are completed', async () => {
    const newest = hoursAgo(24);
    mockListMineAll.mockResolvedValue([
      completedAssessment(hoursAgo(500), { id: 'older' }),
      completedAssessment(newest, { id: 'newer' }),
    ]);

    const { getByText } = renderHome();

    await waitFor(() => {
      expect(getByText(savedAtLabel(newest))).toBeTruthy();
    });
  });

  it('falls back to the empty state only when nothing has been assessed', async () => {
    mockListMineAll.mockResolvedValue([]);

    const { getByTestId } = renderHome();

    await waitFor(() => {
      expect(getByTestId('vitality-hero-start')).toBeTruthy();
    });
  });
});
