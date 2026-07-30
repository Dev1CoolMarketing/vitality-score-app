import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Brain,
  Droplets,
  Dumbbell,
  Moon,
  Plus,
  type LucideIcon,
} from 'lucide-react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  DEFAULT_LIFESTYLE_GOALS,
  getStressBucket,
  type LifestyleGoals,
  type LifestyleTileMetricKey,
  type TodayLifestyle,
} from '@/lib/careTracking';

/** Re-exported so existing importers keep their current path. */
export type LifestyleTileKey = LifestyleTileMetricKey;

type TileConfig = {
  /** [light, dark] — the filled-state border, icon, and value colour. */
  accent: readonly [string, string];
  icon: LucideIcon;
  key: LifestyleTileKey;
  label: string;
  unit: string;
};

/**
 * Same four brand hues the habit trend cards use (see HabitsTrendDashboard's habitColors), so
 * a metric keeps one identity across Today and Trends. Both values are text-safe on their
 * theme's card background.
 */
const tiles: TileConfig[] = [
  {
    accent: ['#2E5530', '#7CC07C'],
    icon: Moon,
    key: 'sleepHours',
    label: 'Sleep',
    unit: 'h',
  },
  {
    accent: ['#9C4221', '#E08A5A'],
    icon: Brain,
    key: 'stressLevel',
    label: 'Stress',
    unit: '/10',
  },
  {
    accent: ['#2C6E6A', '#6FC2BC'],
    icon: Droplets,
    key: 'hydrationOz',
    label: 'Hydration',
    unit: 'oz',
  },
  {
    accent: ['#7A5C1E', '#D2B26A'],
    icon: Dumbbell,
    key: 'exerciseDurationMinutes',
    label: 'Exercise',
    unit: 'min',
  },
];

const formatTileValue = (key: LifestyleTileKey, value: number | null) => {
  if (value === null) return null;
  if (key === 'sleepHours') return Number.isInteger(value) ? String(value) : value.toFixed(1);
  return String(Math.round(value));
};

/**
 * Stress reads as a word rather than "6 /10" — the sheet captures five labeled buckets, so
 * showing the number here would ask the user to decode what they picked by name.
 */
const getTileDisplay = (key: LifestyleTileKey, value: number | null, unit: string) => {
  if (key === 'stressLevel') {
    const bucket = getStressBucket(value);
    return bucket ? { unit: null, value: bucket.label } : null;
  }
  const formatted = formatTileValue(key, value);
  return formatted === null ? null : { unit, value: formatted };
};

const goalLabel = (key: LifestyleTileKey, goals: LifestyleGoals) => {
  if (key === 'sleepHours') return `Goal ${goals.sleepGoalHours} h`;
  if (key === 'hydrationOz') return `Goal ${goals.hydrationGoalOz} oz`;
  if (key === 'exerciseDurationMinutes') return `Goal ${goals.exerciseGoalMinutes} min`;
  return `Aiming at or below ${goals.stressCeiling}`;
};

type TodayLifestyleTilesProps = {
  goals?: LifestyleGoals;
  onPressMetric: (key: LifestyleTileKey) => void;
  values: TodayLifestyle;
};

export default function TodayLifestyleTiles({
  goals = DEFAULT_LIFESTYLE_GOALS,
  onPressMetric,
  values,
}: TodayLifestyleTilesProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const handlePress = (key: LifestyleTileKey) => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPressMetric(key);
  };

  return (
    <View style={styles.row}>
      {tiles.map((tile) => {
        const raw = values[tile.key];
        const Icon = tile.icon;
        const display = getTileDisplay(tile.key, raw, tile.unit);
        const logged = display !== null;
        const accent = tile.accent[resolvedTheme === 'dark' ? 1 : 0];
        return (
          <View key={tile.key} style={styles.tileSlot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                logged
                  ? `${tile.label}, ${display.value}${
                      display.unit ? ` ${display.unit}` : ''
                    } logged today. ${goalLabel(tile.key, goals)}. Tap to edit.`
                  : `${tile.label} not logged today. Tap to add.`
              }
              onPress={() => handlePress(tile.key)}
              style={({ pressed }) => [
                styles.tile,
                // A 10% wash plus the accent border, so "done today" reads across the whole
                // row at a glance rather than by inspecting four borders.
                logged && { borderColor: accent, backgroundColor: `${accent}1A` },
                pressed && [styles.tilePressed, { borderColor: palette.accentText }],
              ]}
              testID={`today-tile-${tile.key}`}
            >
              <View style={styles.iconWrap}>
                <Icon color={logged ? accent : palette.textMuted} size={20} />
              </View>

              <View style={styles.valueSlot}>
                {logged ? (
                  <View style={styles.valueRow}>
                    <Text
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      numberOfLines={1}
                      style={styles.value}
                    >
                      {display.value}
                    </Text>
                    {display.unit ? <Text style={styles.unit}>{display.unit}</Text> : null}
                  </View>
                ) : (
                  // "Add" rather than an em dash — a dash reads as "no data available",
                  // a plus reads as "you can do something here".
                  <Plus color={palette.accentText} size={20} strokeWidth={2.8} />
                )}
              </View>

              <Text numberOfLines={1} style={[styles.label, !logged && styles.labelEmpty]}>
                {tile.label}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    row: {
      width: '100%',
      flexDirection: 'row',
      gap: 12,
    },
    tileSlot: {
      // Equal outer slots keep content from affecting horizontal distribution.
      flex: 1,
      minWidth: 0,
    },
    tile: {
      width: '100%',
      // Content-driven height. 44 is the accessibility floor, not a fixed size.
      minHeight: 44,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      paddingVertical: 14,
      paddingHorizontal: 8,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    tilePressed: {
      transform: [{ scale: 0.97 }],
    },
    iconWrap: {
      height: 22,
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Fixed so the tile does not resize when a value first lands.
    valueSlot: {
      height: 26,
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
    valueRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: 2,
    },
    value: {
      // Not alignSelf: 'center' — the text needs to own the row's width for
      // adjustsFontSizeToFit to have anything to shrink into ("Overwhelmed" at 4-up).
      flexShrink: 1,
      color: palette.text,
      fontSize: 20,
      lineHeight: 24,
      fontWeight: '800',
      textAlign: 'center',
    },
    unit: {
      alignSelf: 'center',
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: '600',
      textAlign: 'center',
    },
    label: {
      alignSelf: 'stretch',
      height: 16,
      color: palette.textMuted,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '600',
      textAlign: 'center',
    },
    labelEmpty: {
      color: palette.accentText,
      fontWeight: '700',
    },
  });
