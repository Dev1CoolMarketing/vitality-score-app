import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react-native';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';

import type { WeeklyAverageCard } from '@/lib/trackingOverview';

type WeeklyAveragesRowProps = {
  cards: WeeklyAverageCard[];
  title?: string;
};

const renderTrendIcon = (delta: number) => {
  if (Math.abs(delta) < 0.05) {
    return <Minus color="#5F695C" size={14} />;
  }
  return delta > 0 ? (
    <TrendingUp color="#447744" size={14} />
  ) : (
    <TrendingDown color="#8A3220" size={14} />
  );
};

const getTrendLabel = (delta: number | null) => {
  if (delta === null) return '';
  if (Math.abs(delta) < 0.05) return 'Flat';
  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`;
};

export default function WeeklyAverageRow({
  cards,
  title = 'Weekly averages',
}: WeeklyAveragesRowProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const useEvenLayout = cards.length <= 3;

  const renderCard = (card: WeeklyAverageCard) => {
    const trendLabel = getTrendLabel(card.delta);
    const accessibilityLabel = trendLabel
      ? `${card.label}, ${card.valueLabel}, ${trendLabel} from last week.`
      : `${card.label}, ${card.valueLabel}.`;

    return (
      <View
        accessibilityLabel={accessibilityLabel}
      key={card.key}
      style={[styles.card, useEvenLayout ? styles.cardEven : styles.cardScrollable]}
      testID={`weekly-average-card-${card.key}`}
      >
        <Text numberOfLines={2} style={styles.cardLabel}>
          {card.label}
        </Text>
        <Text numberOfLines={1} style={styles.cardValue}>
          {card.valueLabel}
        </Text>
        {card.delta === null ? null : (
          <View style={styles.cardMeta} testID={`weekly-average-card-meta-${card.key}`}>
            {renderTrendIcon(card.delta)}
            <Text style={styles.cardMetaLabel}>{trendLabel}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{title}</Text>
      {useEvenLayout ? (
        <View style={styles.row}>{cards.map(renderCard)}</View>
      ) : (
        <ScrollView
          horizontal
          contentContainerStyle={styles.scrollRow}
          showsHorizontalScrollIndicator={false}
        >
          {cards.map(renderCard)}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  section: {
    gap: 12,
  },
  title: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  scrollRow: {
    gap: 12,
    paddingRight: 8,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 10,
    paddingVertical: 14,
    gap: 8,
  },
  cardEven: {
    flex: 1,
    minWidth: 0,
  },
  cardScrollable: {
    width: 112,
  },
  cardLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    minHeight: 32,
    textAlign: 'center',
  },
  cardValue: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cardMetaLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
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
