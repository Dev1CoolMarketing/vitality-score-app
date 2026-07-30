import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Brain, Heart, Moon, Zap } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import MetricRow from '@/components/vitality/MetricRow';
import type { VitalityCategory } from '@/components/vitality/config';
import type { EnergyScoreKey, EnergyScores } from '@/lib/vitality';

type CategoryColumnProps = {
  category: VitalityCategory;
  onChange: (metricId: EnergyScoreKey, value: number) => void;
  onOpenDescription: (
    metricId: EnergyScoreKey,
    restoreFocus?: (() => void) | null,
  ) => void;
  onResetCategory: (metricIds: EnergyScoreKey[]) => void;
  values: EnergyScores;
};

function getCategoryIcon(
  icon: VitalityCategory['icon'],
  color: string,
) {
  switch (icon) {
    case 'heart':
      return <Heart color={color} size={18} />;
    case 'zap':
      return <Zap color={color} size={18} />;
    case 'brain':
      return <Brain color={color} size={18} />;
    case 'moon':
      return <Moon color={color} size={18} />;
    default:
      return <Heart color={color} size={18} />;
  }
}

export default function CategoryColumn({
  category,
  onChange,
  onOpenDescription,
  onResetCategory,
  values,
}: CategoryColumnProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const canReset = category.metricOrder.some((metricId) => values[metricId] !== null);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: category.accentTint },
            ]}
          >
            {getCategoryIcon(category.icon, category.accentColor)}
          </View>
          <Text style={styles.title}>{category.label}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={!canReset}
          onPress={() => onResetCategory(category.metricOrder)}
          style={[
            styles.resetButton,
            !canReset && styles.resetButtonDisabled,
          ]}
        >
          <Text style={styles.resetButtonLabel}>Reset</Text>
        </Pressable>
      </View>

      <View style={styles.metricStack}>
        {category.metricOrder.map((metricId) => (
          <MetricRow
            key={metricId}
            accentColor={category.accentColor}
            accentTint={category.accentTint}
            descriptor={category.metrics[metricId]}
            metricId={metricId}
            onChange={(value) => onChange(metricId, value)}
            onOpenDescription={onOpenDescription}
            value={values[metricId]}
          />
        ))}
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    padding: 16,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
  },
  resetButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  resetButtonDisabled: {
    opacity: 0.45,
  },
  resetButtonLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  metricStack: {
    gap: 16,
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private helpers render only beneath the default export, which
// subscribes to the theme and syncs these bindings at render time.
// eslint-disable-next-line prefer-const
let palette: AppPalette = darkPalette;
// eslint-disable-next-line prefer-const
let styles = themedStyles.dark;
