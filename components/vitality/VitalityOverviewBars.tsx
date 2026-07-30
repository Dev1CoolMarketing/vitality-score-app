import { useEffect, useMemo, useRef } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowDown, ArrowUp, Brain, Mars, PersonStanding } from "lucide-react-native";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type {
  VitalityCategoryScoreSummary,
  VitalityTrendCategoryKey,
} from "@/lib/vitality";
import { VITALITY_WORD } from "@/lib/branding";

const vNumberLogo = require("../../assets/images/vitality-logo.png");

type VitalityBarKey = "vitality" | VitalityTrendCategoryKey;
type VitalityBarDelta = {
  direction: "down" | "up";
  value: string;
};

// Green-family gradients matched to this app's category accents
// (deep forest / mid green / sage — see components/vitality/config.ts).
export const vitalityBarGradients: Record<
  VitalityBarKey,
  readonly [string, string]
> = {
  vitality: ["#7DC07E", "#3B5A3B"],
  sexualVitalityScore: ["#FF5555", "#993333"],
  mentalVitalityScore: ["#FA8D00", "#945300"],
  physicalVitalityScore: ["#047FF9", "#024B93"],
};

export const vitalityBarTrackGradients: Record<
  VitalityBarKey,
  readonly [string, string]
> = {
  vitality: ["#527B53", "#223322"],
  sexualVitalityScore: ["#9E4040", "#4D1C1C"],
  mentalVitalityScore: ["#A25D00", "#543000"],
  physicalVitalityScore: ["#045FAE", "#012D57"],
};

/**
 * Solid dark tracks for the category rings, taken from the domain bars' own dark
 * track stops so a ring and its bar read as the same object. Without these the
 * rings fall back to `category.tint`, which is a near-white wash.
 */
export const vitalityRingTrackColors: Record<VitalityTrendCategoryKey, string> = {
  sexualVitalityScore: vitalityBarTrackGradients.sexualVitalityScore[0],
  mentalVitalityScore: vitalityBarTrackGradients.mentalVitalityScore[0],
  physicalVitalityScore: vitalityBarTrackGradients.physicalVitalityScore[0],
};

export const vitalityBarIconTints: Record<VitalityBarKey, string> = {
  vitality: "#E9F4E9",
  sexualVitalityScore: "#FDEAEA",
  mentalVitalityScore: "#FCEFDC",
  physicalVitalityScore: "#E3F0FE",
};

export const vitalityBarIcons: Record<VitalityTrendCategoryKey, typeof Brain> = {
  sexualVitalityScore: Mars,
  mentalVitalityScore: Brain,
  physicalVitalityScore: PersonStanding,
};

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

/**
 * Icons sit inside the bar, matching the per-domain header bar on the hero's
 * breakdown slides. 34 is the bar's inner height (minHeight 58 − 12/12 padding),
 * so the badge fills the content row exactly and every bar stays the same height.
 */
const IN_BAR_ICON_SIZE = 34;

type VitalityOverviewBarsProps = {
  animated?: boolean;
  animationEntryDurationMs?: number;
  animationFillDurationMs?: number;
  animationMode?: "sequence" | "stagger";
  animationStartDelayMs?: number;
  animationStaggerMs?: number;
  categories: VitalityCategoryScoreSummary[];
  rowDeltaIndicators?: Partial<Record<VitalityBarKey, VitalityBarDelta>>;
  score: number | null;
  scorePosition?: "top" | "bottom";
  scoreLabel?: string;
  scoreMax?: number;
  showTotal?: boolean;
  testIDPrefix?: string;
  trackTone?: "light" | "dark";
  title?: string | null;
  titleColor?: string;
};

export default function VitalityOverviewBars({
  animated = false,
  animationEntryDurationMs = 280,
  animationFillDurationMs = 760,
  animationMode = "stagger",
  animationStartDelayMs = 0,
  animationStaggerMs = 180,
  categories,
  rowDeltaIndicators,
  score,
  scorePosition = "top",
  scoreLabel = `Total ${VITALITY_WORD}`,
  scoreMax = 100,
  showTotal = true,
  testIDPrefix,
  trackTone = "light",
  title,
  titleColor,
}: VitalityOverviewBarsProps) {
  const rows = useMemo(() => {
    const categoryRows = categories.slice(0, 3).map((category) => ({
      key: category.key,
      label: category.shortLabel,
      value: category.value,
      max: category.max,
      Icon: vitalityBarIcons[category.key],
    }));
    if (!showTotal) {
      return categoryRows;
    }
    const vitalityRow = {
      key: "vitality" as const,
      label: scoreLabel,
      value: score,
      max: scoreMax,
      Icon: null,
    };

    return scorePosition === "bottom"
      ? [...categoryRows, vitalityRow]
      : [vitalityRow, ...categoryRows];
  }, [categories, score, scoreLabel, scoreMax, scorePosition, showTotal]);
  const rowAnimations = useRef(
    Array.from({ length: 4 }, () => ({
      fill: new Animated.Value(animated ? 0 : 1),
      opacity: new Animated.Value(animated ? 0 : 1),
      translateY: new Animated.Value(animated ? 10 : 0),
    })),
  ).current;
  const animationSignature = useMemo(
    () =>
      rows
        .map((row) => `${row.key}:${row.value ?? "null"}:${row.max}`)
        .join("|"),
    [rows],
  );

  useEffect(() => {
    if (!animated) {
      rowAnimations.forEach(({ fill, opacity, translateY }) => {
        fill.setValue(1);
        opacity.setValue(1);
        translateY.setValue(0);
      });
      return;
    }

    rowAnimations.forEach(({ fill, opacity, translateY }) => {
      fill.setValue(0);
      opacity.setValue(0);
      translateY.setValue(10);
    });

    const staggeredRows = rows.map((_, index) =>
      Animated.parallel([
        Animated.timing(rowAnimations[index].opacity, {
          toValue: 1,
          duration: animationEntryDurationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rowAnimations[index].translateY, {
          toValue: 0,
          duration: animationEntryDurationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rowAnimations[index].fill, {
          toValue: 1,
          duration: animationFillDurationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    );

    const runRows =
      animationMode === "sequence"
        ? Animated.sequence(staggeredRows)
        : Animated.stagger(animationStaggerMs, staggeredRows);
    const sequence =
      animationStartDelayMs > 0
        ? Animated.sequence([Animated.delay(animationStartDelayMs), runRows])
        : runRows;
    sequence.start();

    return () => {
      sequence.stop();
    };
  }, [
    animated,
    animationEntryDurationMs,
    animationFillDurationMs,
    animationMode,
    animationSignature,
    animationStaggerMs,
    animationStartDelayMs,
    rowAnimations,
    rows,
  ]);

  return (
    <View style={styles.stack}>
      {title ? (
        <Text style={[styles.title, titleColor ? { color: titleColor } : null]}>
          {title}
        </Text>
      ) : null}
      {rows.map((row, index) => {
        const gradient = vitalityBarGradients[row.key];
        const fillGradient = [gradient[1], gradient[0]] as const;
        const fillRatio = clampRatio(row.value, row.max);
        const progressTestId = testIDPrefix
          ? `${testIDPrefix}-${row.key}-progress`
          : undefined;
        const iconTestId = testIDPrefix
          ? `${testIDPrefix}-${row.key}-icon`
          : undefined;
        const deltaValueTestId = testIDPrefix
          ? `${testIDPrefix}-${row.key}-delta-value`
          : undefined;
        const deltaIndicator = rowDeltaIndicators?.[row.key];

        const animatedFillWidth = animated
          ? rowAnimations[index].fill.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", `${fillRatio * 100}%`],
            })
          : (`${fillRatio * 100}%` as const);

        return (
          <Animated.View
            key={row.key}
            style={[
              styles.rowGroup,
              animated && {
                opacity: rowAnimations[index].opacity,
                transform: [
                  {
                    translateY: rowAnimations[index].translateY,
                  },
                ],
              },
            ]}
          >
            {scorePosition === "bottom" && row.key === "vitality" ? (
              <View style={styles.aggregateDivider} />
            ) : null}
            <View
              accessibilityLabel={`${row.label} score`}
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: row.max,
                now: row.value ?? 0,
                text:
                  row.value === null
                    ? `Not rated out of ${row.max}`
                    : `${row.value} of ${row.max}`,
              }}
              style={styles.gradientBarTrack}
              testID={progressTestId}
            >
              <LinearGradient
                colors={
                  trackTone === "dark"
                    ? vitalityBarTrackGradients[row.key]
                    : [
                        vitalityBarIconTints[row.key],
                        vitalityBarIconTints[row.key],
                      ]
                }
                end={{ x: 1, y: 0 }}
                start={{ x: 0, y: 0 }}
                style={styles.gradientBarTrackBase}
              />
              <Animated.View
                style={[
                  styles.gradientBarFillWrap,
                  { width: animatedFillWidth },
                ]}
              >
                <LinearGradient
                  colors={fillGradient}
                  end={{ x: 1, y: 1 }}
                  start={{ x: 0, y: 0 }}
                  style={styles.gradientBarFill}
                />
              </Animated.View>
              <View style={styles.gradientBarContent}>
                <View style={styles.barLead}>
                  {row.Icon ? (
                    <View
                      style={[
                        styles.iconBadge,
                        {
                          backgroundColor: vitalityBarIconTints[row.key],
                          borderColor: gradient[0],
                        },
                      ]}
                      testID={iconTestId}
                    >
                      <row.Icon color={gradient[1]} size={18} strokeWidth={2.1} />
                    </View>
                  ) : (
                    // Same badge chrome as the category rows, not a bare Image:
                    // vitality-logo.png has no alpha channel, so inside a bar it
                    // would paint an opaque white square. The badge clips it to
                    // the disc every other row already uses.
                    <View
                      style={[
                        styles.iconBadge,
                        styles.logoBadge,
                        {
                          backgroundColor: vitalityBarIconTints[row.key],
                          borderColor: gradient[0],
                        },
                      ]}
                      testID={iconTestId}
                    >
                      <Image
                        source={vNumberLogo}
                        style={styles.logo}
                        resizeMode="contain"
                        accessibilityIgnoresInvertColors
                      />
                    </View>
                  )}
                  <Text style={styles.barLabel} numberOfLines={1}>
                    {row.label}
                  </Text>
                </View>
                <View style={[styles.pill, deltaIndicator ? styles.pillExpanded : null]}>
                  <Text style={styles.pillValue}>
                    {row.value ?? "—"}/{row.max}
                  </Text>
                  {deltaIndicator ? (
                    <View style={styles.pillDeltaInline}>
                      <Text
                        style={[
                          styles.pillDeltaValue,
                          deltaIndicator.direction === "up"
                            ? styles.pillDeltaValueUp
                            : styles.pillDeltaValueDown,
                        ]}
                        testID={deltaValueTestId}
                      >
                        {deltaIndicator.value}
                      </Text>
                      {deltaIndicator.direction === "up" ? (
                        <ArrowUp color="#4ADE80" size={12} strokeWidth={3} />
                      ) : (
                        <ArrowDown color="#EF4444" size={12} strokeWidth={3} />
                      )}
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    width: "100%",
    gap: 12,
  },
  title: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  rowGroup: {
    width: "100%",
    gap: 12,
  },
  aggregateDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "#D7E1D8",
    opacity: 0.95,
  },
  iconBadge: {
    width: IN_BAR_ICON_SIZE,
    height: IN_BAR_ICON_SIZE,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  // Clips the alpha-less logo to the badge disc.
  logoBadge: {
    overflow: "hidden",
  },
  logo: {
    width: IN_BAR_ICON_SIZE,
    height: IN_BAR_ICON_SIZE,
  },
  gradientBarTrack: {
    width: "100%",
    minHeight: 58,
    borderRadius: 20,
    overflow: "hidden",
  },
  gradientBarTrackBase: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  gradientBarFill: {
    flex: 1,
  },
  gradientBarFillWrap: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 20,
    overflow: "hidden",
  },
  gradientBarContent: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  barLead: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  barLabel: {
    flexShrink: 1,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    textShadowColor: "rgba(15, 23, 42, 0.18)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  pill: {
    borderRadius: 999,
    backgroundColor: "#050505",
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  pillExpanded: {
    paddingHorizontal: 14,
    maxWidth: "56%",
  },
  pillValue: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  pillDeltaInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  pillDeltaValue: {
    fontSize: 13,
    fontWeight: "900",
  },
  pillDeltaValueUp: {
    color: "#4ADE80",
  },
  pillDeltaValueDown: {
    color: "#EF4444",
  },
});
