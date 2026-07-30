import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlaskConical, Minus, TrendingDown, TrendingUp } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import {
  getReferenceSuggestion,
  hormoneDefinitions,
  type HormoneTestType,
} from '@/lib/hormoneReadings';
import {
  getHormoneDetailAccessibilityLabel,
  type HormoneLevelRow,
} from '@/lib/trackingOverview';

type HormoneLevelsSectionProps = {
  onRowPress: (row: HormoneLevelRow) => void;
  rows: HormoneLevelRow[];
};

const renderTrendIcon = (delta: number | null) => {
  if (delta === null || Math.abs(delta) < 0.05) {
    return <Minus color="#5F695C" size={14} />;
  }
  return delta > 0 ? (
    <TrendingUp color="#447744" size={14} />
  ) : (
    <TrendingDown color="#8A3220" size={14} />
  );
};

const getTrendLabel = (delta: number | null, unit: string) => {
  if (delta === null) return 'No prior reading';
  if (Math.abs(delta) < 0.05) return 'No change';
  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)} ${unit}`;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const buildRangeVisualModel = (value: number, low: number, high: number) => {
  const span = Math.max(high - low, 1);
  const padding = span * 0.3;
  const domainMin = Math.max(0, low - padding);
  const domainMax = high + padding;
  const domainSpan = Math.max(domainMax - domainMin, 1);

  return {
    highLabel: `${high.toFixed(0)}`,
    lowLabel: `${low.toFixed(0)}`,
    markerPosition: clamp01((value - domainMin) / domainSpan),
    normalStart: clamp01((low - domainMin) / domainSpan),
    normalWidth: clamp01((high - low) / domainSpan),
  };
};

const getRangeStatusColor = (status: HormoneLevelRow['rangeStatus']) => {
  if (status === 'below') return '#F97316';
  if (status === 'above') return '#DC2626';
  return '#447744';
};

export default function HormoneLevelsSection({
  onRowPress,
  rows,
}: HormoneLevelsSectionProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Hormone levels</Text>
      </View>

      <View style={styles.list}>
        {rows.map((row, index) => (
          (() => {
            const normalizedTestType = hormoneDefinitions[row.hormoneKey].testTypes.includes(
              row.testType as HormoneTestType,
            )
              ? (row.testType as HormoneTestType)
              : hormoneDefinitions[row.hormoneKey].defaultTestType;
            const suggestion = getReferenceSuggestion({
              hormone: row.hormoneKey,
              testType: normalizedTestType,
            });
            const rangeLow =
              typeof row.referenceRangeLow === 'number'
                ? row.referenceRangeLow
                : suggestion?.unit === row.unit
                  ? suggestion.low
                  : null;
            const rangeHigh =
              typeof row.referenceRangeHigh === 'number'
                ? row.referenceRangeHigh
                : suggestion?.unit === row.unit
                  ? suggestion.high
                  : null;
            const showRangeBar =
              row.hormoneKey === 'testosterone' &&
              typeof rangeLow === 'number' &&
              typeof rangeHigh === 'number' &&
              rangeHigh > rangeLow;
            const rangeModel =
              showRangeBar && rangeLow !== null && rangeHigh !== null
                ? buildRangeVisualModel(row.latestValue, rangeLow, rangeHigh)
                : null;

            return (
              <Pressable
                accessibilityLabel={getHormoneDetailAccessibilityLabel(row)}
                accessibilityRole="button"
                key={row.id + index}
                onPress={() => onRowPress(row)}
                style={[styles.row, showRangeBar ? styles.rowExpanded : null]}
              >
                <View style={styles.iconCircle}>
                  <FlaskConical color="#447744" size={16} />
                </View>
                <View style={styles.content}>
                  <Text style={styles.rowTitle}>
                    {row.hormoneKey === 'testosterone'
                      ? `Last ${row.testType} Testosterone`
                      : 'Estradiol'}
                  </Text>
                  <Text numberOfLines={2} style={styles.rowSubtitle}>
                    {row.subLabel}
                  </Text>

                  {rangeModel ? (
                    <View style={styles.rangeBlock}>
                      <View
                        style={styles.rangeTrack}
                        testID={`hormone-range-bar-${row.hormoneKey}`}
                      >
                        <View
                          style={[
                            styles.rangeZone,
                            {
                              left: `${rangeModel.normalStart * 100}%`,
                              width: `${rangeModel.normalWidth * 100}%`,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.rangeMarker,
                            {
                              backgroundColor: getRangeStatusColor(row.rangeStatus),
                              left: `${rangeModel.markerPosition * 100}%`,
                            },
                          ]}
                        />
                      </View>
                      <View style={styles.rangeLabelsRow}>
                        <Text style={styles.rangeLabel}>{rangeModel.lowLabel}</Text>
                        <Text style={styles.rangeLabel}>
                          {rangeModel.highLabel} {row.unit}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.valueMetaRow}>
                    <Text style={styles.valueLabel}>
                      {row.latestValue} {row.unit}
                    </Text>
                    <View style={styles.deltaRow}>
                      {renderTrendIcon(row.delta)}
                      <Text style={styles.deltaLabel}>
                        {getTrendLabel(row.delta, row.unit)}
                      </Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })()
        ))}
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    padding: 16,
    gap: 14,
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowExpanded: {
    paddingVertical: 14,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF3E6',
  },
  content: {
    flex: 1,
    gap: 8,
  },
  rowTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  rowSubtitle: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  rangeBlock: {
    gap: 8,
  },
  rangeTrack: {
    position: 'relative',
    height: 12,
    borderRadius: 999,
    backgroundColor: '#DCE7F0',
    overflow: 'hidden',
  },
  rangeZone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: '#86EFAC',
  },
  rangeMarker: {
    position: 'absolute',
    top: -4,
    width: 12,
    height: 20,
    borderRadius: 999,
    marginLeft: -6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  rangeLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rangeLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  valueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  valueLabel: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '900',
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  deltaLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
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
