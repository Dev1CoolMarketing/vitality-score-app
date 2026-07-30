/**
 * Trademark/brand switch.
 *
 * Set EXPO_PUBLIC_TRADEMARK_NAME in .env to either "Vitality Score" (default)
 * or "Vigor Score". All user-visible copy derives from these exports, so the
 * whole app rebrands from the one variable ("Mental Vitality" → "Mental
 * Vigor", etc.). Code identifiers, testIDs, storage keys, deep-link schemes,
 * and API fields are intentionally NOT affected.
 */
const RAW_NAME = process.env.EXPO_PUBLIC_TRADEMARK_NAME;

export const TRADEMARK_NAME: 'Vitality Score' | 'Vigor Score' =
  RAW_NAME === 'Vigor Score' ? 'Vigor Score' : 'Vitality Score';

/** The standalone brand word: "Vitality" or "Vigor". */
export const VITALITY_WORD = TRADEMARK_NAME === 'Vigor Score' ? 'Vigor' : 'Vitality';

/** Lowercase brand word for mid-sentence prose: "vitality" or "vigor". */
export const VITALITY_WORD_LC = VITALITY_WORD.toLowerCase();

/** Brand domain (lowercase), referenced by legal pages. */
export const BRAND_DOMAIN = TRADEMARK_NAME === 'Vigor Score' ? 'vigorscore.org' : 'vitalityscore.org';

/** Canonical brand site URL. */
export const BRAND_SITE_URL = `https://${BRAND_DOMAIN}`;

const IS_REBRANDED = TRADEMARK_NAME !== 'Vitality Score';

/**
 * Rewrites brand terms inside a copy string. Word-boundary based, so
 * identifiers like sexualVitalityScore are never touched.
 */
export function brandText(text: string): string {
  if (!IS_REBRANDED) return text;
  return text.replace(/\bVitality\b/g, VITALITY_WORD).replace(/\bvitality\b/g, VITALITY_WORD_LC);
}

/**
 * Deeply rewrites brand terms in every string value of a copy structure
 * (arrays/objects). Use only on pure copy data — never on config carrying
 * ids, URLs, or storage keys.
 */
export function brandDeep<T>(value: T): T {
  if (!IS_REBRANDED) return value;
  return deepMap(value) as T;
}

function deepMap(value: unknown): unknown {
  if (typeof value === 'string') return brandText(value);
  if (Array.isArray(value)) return value.map(deepMap);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) out[key] = deepMap(v);
    return out;
  }
  return value;
}
