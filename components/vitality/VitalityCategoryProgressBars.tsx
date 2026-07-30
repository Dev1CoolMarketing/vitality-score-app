import { StyleSheet, Text, View } from 'react-native';
import { Activity, Brain, Heart } from 'lucide-react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import type {
  VitalityCategoryScoreSummary,
  VitalityTrendCategoryKey,
} from '@/lib/vitality';
import { VITALITY_WORD } from '@/lib/branding';

type VitalityCategoryProgressBarsProps = {
  categories: VitalityCategoryScoreSummary[];
  testIDPrefix?: string;
};

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

const categoryVisuals: Record<
  VitalityTrendCategoryKey,
  {
    Icon: typeof Heart;
    label: string;
  }
> = {
  sexualVitalityScore: {
    Icon: Heart,
    label: `Sexual ${VITALITY_WORD}`,
  },
  mentalVitalityScore: {
    Icon: Brain,
    label: `Mental ${VITALITY_WORD}`,
  },
  physicalVitalityScore: {
    Icon: Activity,
    label: `Physical ${VITALITY_WORD}`,
  },
};

export default function VitalityCategoryProgressBars({
  categories,
  testIDPrefix,
}: VitalityCategoryProgressBarsProps) {
  const { resolvedTheme } = useAppTheme();
  const themeIndex = resolvedTheme === 'dark' ? 1 : 0;
  return (
    <View style={styles.stack}>
      {categories.slice(0, 3).map((category) => {
        const ratio = clampRatio(category.value, category.max);
        const numericValue = category.value ?? 0;
        const valueLabel = category.value ?? '—';
        const progressTestId = testIDPrefix
          ? `${testIDPrefix}-${category.key}-progress`
          : undefined;
        const iconTestId = testIDPrefix
          ? `${testIDPrefix}-${category.key}-icon`
          : undefined;
        const visual = categoryVisuals[category.key];
        const Icon = visual.Icon;

        return (
          <View key={category.key} style={styles.row}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: category.tint, borderColor: category.color },
              ]}
              testID={iconTestId}
            >
              <Icon color={category.color} size={16} strokeWidth={2.4} />
            </View>
            <View style={styles.rowContent}>
              <View style={styles.rowHeader}>
                <Text style={styles.rowLabel}>{visual.label}</Text>
                <Text
                  style={[
                    styles.rowValue,
                    // textColor, not the fill: #EEAA44 is 2.01:1 on a light card.
                    { color: category.textColor[themeIndex] },
                  ]}
                >
                  {valueLabel}
                  <Text style={styles.rowScale}>/{category.max}</Text>
                </Text>
              </View>
              <View
                accessibilityLabel={`${visual.label} score`}
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: category.max,
                  now: numericValue,
                  text:
                    category.value === null
                      ? `Not rated out of ${category.max}`
                      : `${category.value} of ${category.max}`,
                }}
                style={[styles.track, { backgroundColor: category.tint }]}
                testID={progressTestId}
              >
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: category.color,
                      width: `${ratio * 100}%`,
                    },
                  ]}
                />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    width: '100%',
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  rowContent: {
    flex: 1,
    gap: 8,
    justifyContent: 'center',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F140E',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  rowValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  rowScale: {
    color: '#5F695C',
    fontSize: 13,
    fontWeight: '700',
  },
  track: {
    width: '100%',
    height: 12,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
