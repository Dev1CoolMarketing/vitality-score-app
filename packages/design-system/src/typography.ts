import { brandPalette } from './colors';

export const typography = {
  fontFamily: `'Inter', 'system-ui', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  sizes: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
  },
  weights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
};

type VariantConfig = {
  fontSize: number;
  lineHeight: number;
  fontWeight: number | string;
  letterSpacing?: number;
  textTransform?: 'uppercase' | 'none';
  color?: string;
};

type NativeVariantStyle = VariantConfig & { fontFamily: string };
type WebVariantStyle = {
  fontFamily: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: number | string;
  letterSpacing?: string;
  textTransform?: 'uppercase' | 'none';
  color?: string;
};

type Variant = {
  native: NativeVariantStyle;
  web: WebVariantStyle;
};

const createVariant = (config: VariantConfig): Variant => {
  const withFamily: NativeVariantStyle = { ...config, fontFamily: typography.fontFamily };
  return {
    native: withFamily,
    web: {
      fontFamily: typography.fontFamily,
      fontSize: `${config.fontSize}px`,
      lineHeight: `${config.lineHeight}px`,
      fontWeight: config.fontWeight,
      letterSpacing: config.letterSpacing != null ? `${config.letterSpacing}px` : undefined,
      textTransform: config.textTransform,
      color: config.color,
    },
  };
};

export const textVariants = {
  pageTitle: createVariant({
    fontSize: 30,
    lineHeight: 38,
    fontWeight: typography.weights.bold,
    letterSpacing: -0.3,
    color: brandPalette.text,
  }),
  sectionTitle: createVariant({
    fontSize: 22,
    lineHeight: 28,
    fontWeight: typography.weights.bold,
    letterSpacing: -0.2,
    color: brandPalette.text,
  }),
  sectionSubtitle: createVariant({
    fontSize: 14,
    lineHeight: 20,
    fontWeight: typography.weights.medium,
    color: brandPalette.textMuted,
  }),
  eyebrow: createVariant({
    fontSize: 11,
    lineHeight: 14,
    fontWeight: typography.weights.bold,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: brandPalette.textMuted,
  }),
  body: createVariant({
    fontSize: 15,
    lineHeight: 22,
    fontWeight: typography.weights.medium,
    color: brandPalette.text,
  }),
  caption: createVariant({
    fontSize: 12,
    lineHeight: 16,
    fontWeight: typography.weights.medium,
    color: brandPalette.textMuted,
  }),
};

export type TextVariant = keyof typeof textVariants;

export function getTextVariant(variant: TextVariant, platform: 'native' | 'web' = 'native') {
  return textVariants[variant][platform];
}
