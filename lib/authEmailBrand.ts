export const AUTH_EMAIL_BRAND_QUERY_PARAM = 'brand';
export const VITALITY_AUTH_EMAIL_BRAND = 'vitality';
export const TSHOTS_AUTH_EMAIL_BRAND = 'tshots';
export const LAST_AUTH_BRAND_METADATA_KEY = 'last_auth_brand';

export const VITALITY_AUTH_BRAND_METADATA = {
  [LAST_AUTH_BRAND_METADATA_KEY]: VITALITY_AUTH_EMAIL_BRAND,
} as const;

export function appendAuthEmailBrand(
  value: string,
  brand: string = VITALITY_AUTH_EMAIL_BRAND,
): string {
  try {
    const parsed = new URL(value);
    parsed.searchParams.set(AUTH_EMAIL_BRAND_QUERY_PARAM, brand);
    return parsed.toString();
  } catch {
    const separator = value.includes('?') ? '&' : '?';
    return `${value}${separator}${AUTH_EMAIL_BRAND_QUERY_PARAM}=${encodeURIComponent(brand)}`;
  }
}

export function readAuthEmailBrand(value?: string | null): string | null {
  if (!value?.trim()) {
    return null;
  }

  try {
    const parsed = new URL(value);
    return parsed.searchParams.get(AUTH_EMAIL_BRAND_QUERY_PARAM);
  } catch {
    return null;
  }
}
