/**
 * Trademark/brand switch.
 *
 * Set EXPO_PUBLIC_TRADEMARK_NAME in .env to either "Vitality Score" (default)
 * or "Vigor". All user-visible copy derives from these exports, so the
 * whole app rebrands from the one variable ("Mental Vitality" → "Mental
 * Vigor", etc.). Code identifiers, testIDs, storage keys, deep-link schemes,
 * and API fields are intentionally NOT affected.
 */
const RAW_NAME = process.env.EXPO_PUBLIC_TRADEMARK_NAME;
const IS_VIGOR = RAW_NAME === 'Vigor';

/**
 * Vigor's name is bare ("Vigor", not "Vigor Score") because copy appends the
 * mark itself: `${TRADEMARK_NAME}™` reads "Vigor™" / "Vitality Score™".
 */
export const TRADEMARK_NAME: 'Vitality Score' | 'Vigor' = IS_VIGOR ? 'Vigor' : 'Vitality Score';

/** The product name as a standalone title, matching the home-screen name. */
export const BRAND_DISPLAY_NAME: 'Vitality Score' | 'Vigor™' = IS_VIGOR ? 'Vigor™' : 'Vitality Score';

/**
 * The on-screen title wordmark (header + score card). Vigor's is all caps
 * ("VIGOR™"); Vitality Score keeps its casing. Not for use mid-sentence.
 */
export const BRAND_TITLE: 'Vitality Score™' | 'VIGOR™' = IS_VIGOR ? 'VIGOR™' : 'Vitality Score™';

/** The standalone brand word: "Vitality" or "Vigor". */
export const VITALITY_WORD = IS_VIGOR ? 'Vigor' : 'Vitality';

/** Lowercase brand word for mid-sentence prose: "vitality" or "vigor". */
export const VITALITY_WORD_LC = VITALITY_WORD.toLowerCase();

/** Brand domain (lowercase), referenced by legal pages. */
export const BRAND_DOMAIN = IS_VIGOR ? 'vigorscore.org' : 'vitalityscore.org';

/** Canonical brand site URL. */
export const BRAND_SITE_URL = `https://${BRAND_DOMAIN}`;

const IS_REBRANDED = IS_VIGOR;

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
