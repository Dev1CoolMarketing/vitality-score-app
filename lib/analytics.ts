import { analyticsApi, type AnalyticsEventPayload, type AnalyticsEventType } from './api/analytics';

const memoizedFailures = new Set<string>();
const SENSITIVE_METADATA_KEYS = [
  'email',
  'name',
  'phone',
  'dob',
  'birth',
  'age',
  'gender',
  'address',
  'hormone',
  'testosterone',
  'estradiol',
  'mood',
  'dose',
  'dosage',
  'med',
  'medication',
  'symptom',
  'vitality',
  'sleep',
  'stress',
  'weight',
  'libido',
  'erection',
  'clinic',
  'provider',
  'patient',
  'profile',
];

const sanitizeMetadata = (metadata?: Record<string, unknown>) => {
  if (!metadata) return undefined;
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    const normalized = key.toLowerCase();
    if (SENSITIVE_METADATA_KEYS.some((term) => normalized.includes(term))) {
      continue;
    }
    sanitized[key] = value;
  }
  return Object.keys(sanitized).length ? sanitized : undefined;
};

export async function trackAnalyticsEvent(payload: AnalyticsEventPayload) {
  try {
    await analyticsApi.recordEvent(payload);
  } catch (error) {
    // Avoid spamming console; log once per type/store combo
    const key = `${payload.type}:${payload.storeId}`;
    if (!memoizedFailures.has(key)) {
      console.warn('Failed to record analytics event', payload.type, error);
      memoizedFailures.add(key);
    }
  }
}

export function safeStoreId(id: string | number | null | undefined): string | null {
  if (id === null || id === undefined) return null;
  return String(id);
}

export function makeEventPayload(
  type: AnalyticsEventType,
  params: {
    storeId?: string | number | null;
    productId?: string | null;
    referrer?: string | null;
    metadata?: Record<string, unknown>;
  },
): AnalyticsEventPayload | null {
  const storeId = safeStoreId(params.storeId);
  if (!storeId) return null;
  const metadata = sanitizeMetadata(params.metadata);
  return {
    type,
    storeId,
    productId: params.productId ?? undefined,
    referrer: params.referrer ?? undefined,
    metadata,
  };
}
