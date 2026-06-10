import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlaskConical, Minus, TrendingDown, TrendingUp } from 'lucide-react-native';

import { brandPalette } from '@tshots/design-system';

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

export default function HormoneLevelsSection({
  onRowPress,
  rows,
}: HormoneLevelsSectionProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Hormone levels</Text>
      </View>

      <View style={styles.list}>
        {rows.map((row, index) => (
          <Pressable
            accessibilityLabel={getHormoneDetailAccessibilityLabel(row)}
            accessibilityRole="button"
            key={row.id + index}
            onPress={() => onRowPress(row)}
            style={styles.row}
          >
            <View style={styles.iconCircle}>
              <FlaskConical color="#447744" size={16} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.rowTitle}>
                {row.hormoneKey === 'testosterone' ? 'Testosterone' : 'Estradiol'}
              </Text>
              <Text numberOfLines={2} style={styles.rowSubtitle}>
                {row.testType} · {row.subLabel}
              </Text>
            </View>
            <View style={styles.valueWrap}>
              <Text style={styles.valueLabel}>
                {row.latestValue} {row.unit}
              </Text>
              <View style={styles.deltaRow}>
                {renderTrendIcon(row.delta)}
                <Text style={styles.deltaLabel}>{getTrendLabel(row.delta, row.unit)}</Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    padding: 16,
    gap: 14,
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: brandPalette.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: '#F2EEE3',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF3E6',
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  rowSubtitle: {
    color: brandPalette.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  valueWrap: {
    alignItems: 'flex-end',
    gap: 4,
    maxWidth: 120,
  },
  valueLabel: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'right',
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deltaLabel: {
    color: brandPalette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
});
