import type { Config } from "tailwindcss";
import { brandPalette } from "./colors";
import { radii } from "./radius";

export const tailwindPreset = {
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: brandPalette.primary,
          muted: brandPalette.primaryMuted,
          accent: brandPalette.accent,
          surface: brandPalette.surface,
          "surface-muted": brandPalette.surfaceMuted,
          border: brandPalette.border,
          text: brandPalette.text,
          "text-muted": brandPalette.textMuted,
        },
      },
      borderRadius: { card: radii.card },
      boxShadow: { card: "0 10px 25px rgba(15, 20, 14, 0.08)" },
    },
  },
  plugins: [],
} satisfies Omit<Config, "content">;

export default tailwindPreset;
