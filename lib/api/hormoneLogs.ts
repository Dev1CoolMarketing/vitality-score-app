import { apiRequest } from './client';

export type HormoneFormFactor =
  | 'injection'
  | 'gel'
  | 'cream'
  | 'oral'
  | 'patch'
  | 'pellet'
  | 'nasal'
  | 'other';

export type HormoneLogType = 'monthly' | 'vitality';

export interface HormoneLog {
  id: string;
  logType: HormoneLogType;
  defaultedMetrics?: string[] | null;
  testosteroneLevel: number | null;
  estradiolLevel: number | null;
  doseMg: number | null;
  formFactor: HormoneFormFactor | null;
  hormoneTestType?: string | null;
  hormoneUnit?: string | null;
  referenceRangeLow?: number | null;
  referenceRangeHigh?: number | null;
  labName?: string | null;
  dateTaken: string;
  moodScore: number | null;
  moodNotes: string | null;
  erectionStrength?: number | null;
  morningErections?: number | null;
  libido?: number | null;
  sexualThoughts?: number | null;
  energyLevels?: number | null;
  moodStability?: number | null;
  strengthEndurance?: number | null;
  concentrationSharpness?: number | null;
  bodyComposition?: number | null;
  sleepQuality?: number | null;
  exerciseDurationMinutes?: number | null;
  exerciseIntensity?: string | null;
  sleepHours?: number | null;
  stressLevel?: number | null;
  hydrationOz?: number | null;
  weightLbs?: number | null;
  createdAt: string;
}

export type HormoneLogPayload = Partial<{
  logType: HormoneLogType;
  defaultedMetrics?: string[] | null;
  testosteroneLevel: number | null;
  estradiolLevel: number | null;
  doseMg: number | null;
  formFactor: HormoneFormFactor | null;
  hormoneTestType?: string | null;
  hormoneUnit?: string | null;
  referenceRangeLow?: number | null;
  referenceRangeHigh?: number | null;
  labName?: string | null;
  dateTaken: string;
  moodScore: number | null;
  moodNotes?: string | null;
  erectionStrength?: number | null;
  morningErections?: number | null;
  libido?: number | null;
  sexualThoughts?: number | null;
  energyLevels?: number | null;
  moodStability?: number | null;
  strengthEndurance?: number | null;
  concentrationSharpness?: number | null;
  bodyComposition?: number | null;
  sleepQuality?: number | null;
  exerciseDurationMinutes?: number | null;
  exerciseIntensity?: string | null;
  sleepHours?: number | null;
  stressLevel?: number | null;
  hydrationOz?: number | null;
  weightLbs?: number | null;
}>;

const listMine = (token: string, params?: { limit?: number; offset?: number }) => {
  const search = new URLSearchParams();
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.offset) search.set('offset', String(params.offset));
  const suffix = search.toString() ? `?${search.toString()}` : '';
  return apiRequest<HormoneLog[]>(`/hormone-logs/me${suffix}`, {
    token,
  });
};

const listMineAll = async (token: string, pageSize = 200) => {
  const allLogs: HormoneLog[] = [];
  let offset = 0;

  while (true) {
    const page = await listMine(token, { limit: pageSize, offset });
    allLogs.push(...page);

    if (page.length < pageSize) {
      break;
    }

    offset += page.length;
  }

  return allLogs;
};

export const hormoneLogsApi = {
  create: (token: string, payload: HormoneLogPayload) =>
    apiRequest<HormoneLog>('/hormone-logs', {
      method: 'POST',
      token,
      body: payload,
    }),
  latest: (token: string) =>
    apiRequest<HormoneLog | null>('/hormone-logs/latest', {
      token,
    }),
  listMine,
  listMineAll,
  delete: (token: string, id: string) =>
    apiRequest<void>(`/hormone-logs/${id}`, {
      method: 'DELETE',
      token,
    }),
  update: (
    token: string,
    id: string,
    payload: HormoneLogPayload,
  ) =>
    apiRequest<HormoneLog>(`/hormone-logs/${id}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
};
