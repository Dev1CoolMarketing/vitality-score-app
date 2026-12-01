import { LinearGradient } from "expo-linear-gradient";
import { HelpCircle, RefreshCw, Share2, X } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import VitalityOverviewBars, {
  vitalityBarGradients,
  vitalityBarIcons,
  vitalityBarIconTints,
  vitalityBarTrackGradients,
  vitalityRingTrackColors,
} from "@/components/vitality/VitalityOverviewBars";
import VitalityRingSummary from "@/components/vitality/VitalityRingSummary";
import VitalityShareCard from "@/components/vitality/VitalityShareCard";
import VitalityShareConsentModal from "@/components/vitality/VitalityShareConsentModal";
import { useAppTheme } from "@/hooks/useAppTheme";
import { BRAND_TITLE, TRADEMARK_NAME, VITALITY_WORD } from "@/lib/branding";
import { downloadVitalityScoreImage, downloadVitalityScorePdf, emailVitalityScoreImage } from "@/lib/shareVitalityImage";
import {
  energyLabelMap,
  summarizeVitalityCategoryScores,
  vitalityTrendCategoryConfig,
  type EnergyScores,
  type VitalityBand,
  type VitalityCategoryScoreSummary,
  type VitalityTrendCategoryKey,
} from "@/lib/vitality";

const vitalityScoreLogo = require("@/assets/images/banners/vitality-masculine-score.png");

const MAX_TOTAL_SCORE = 100;
const METRIC_MAX = 10;
const defaultCompactRingGradients = {
  sexualVitalityScore: vitalityBarGradients.sexualVitalityScore,
  mentalVitalityScore: vitalityBarGradients.mentalVitalityScore,
  physicalVitalityScore: ['#0257B7', vitalityBarGradients.physicalVitalityScore[1]],
} as const;
// All three tracks, not just physical's: the fallback is `category.tint`, which
// with the domain palette is a near-white wash, so the rings lost their dark backs.
const defaultCompactRingTrackColors = {
  ...vitalityRingTrackColors,
  physicalVitalityScore: '#045FAE',
} as const;

// Outer overall-ring palette sampled from the Figma dial (node 221:1414):
// the fill sweeps dark → light green toward the progress tip, marked by a
// white tick, with near-charcoal segments for the unfilled remainder.
const OVERALL_RING_COLORS = ["#3C6234", "#7DC07E"] as const;
// Muted green-grey: lighter than the old charcoal so the track reads on the
// dark background, but still clearly dimmer than the #7DC07E fill.
const OVERALL_RING_INACTIVE = "#4D5C4B";
const OVERALL_RING_TIP = "#FFFFFF";
// V2 uses a softer, green-tinged white for its tip + scale marks.
const OVERALL_RING_TIP_DOTS = "#E4EFE1";
// V3's unfilled ticks: deeper than the near-white #E9F4E9 icon tint.
const OVERALL_RING_TRACK_ORIGINAL = "#CDE2C9";
// Separator lines between the V4 box segments.
const OVERALL_RING_BOX_BORDER = "#2C3A28";
// V1 = solid bezel bars, V2 = fine dotted ticks, V3 = the original tick ring,
// V4 = thick gapless boxes with white 10-point borders.
type OverallRingVariant = "bars" | "dots" | "original" | "boxes";
const COMPACT_RING_VARIANT: OverallRingVariant = "boxes";

const howItWorksBullets = [
  "10 quick symptom ratings based on the past 7 days.",
  "Creates one total score plus sexual, mental, and physical views.",
  "Best tracked consistently so trends become easier to spot over time.",
];

type VitalityScoreHeroProps = {
  authenticated: boolean;
  band: VitalityBand | null;
  categories: VitalityCategoryScoreSummary[];
  compactCategoryGradients?: Partial<
    Record<VitalityTrendCategoryKey, readonly [string, string]>
  >;
  compactOverallRingTipColor?: string;
  compactRingSize?: number;
  compactTitle?: string;
  energyScores: EnergyScores | null;
  /** Renders without the card chrome (background, border, shadow) so the hero
      sits directly on the screen background. */
  flat?: boolean;
  /** Shows "?" in place of the score while still drawing the rings — for
      sample data (the onboarding walkthrough) that must not read as the user's. */
  hideScoreValue?: boolean;
  loading?: boolean;
  onCompactClose?: () => void;
  onStartTracking: () => void;
  savedAtLabel?: string | null;
  score: number | null;
  showEmptyDescription?: boolean;
  showHeaderRow?: boolean;
};

const flattenLabel = (value: string) => value.replace(/\n/g, " ");

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

export default function VitalityScoreHero({
  authenticated,
  band,
  categories,
  compactCategoryGradients = defaultCompactRingGradients,
  compactOverallRingTipColor = OVERALL_RING_TIP,
  compactRingSize = 224,
  compactTitle,
  energyScores,
  flat = false,
  hideScoreValue = false,
  loading = false,
  onCompactClose,
  onStartTracking,
  savedAtLabel,
  score,
  showEmptyDescription = true,
  showHeaderRow = true,
}: VitalityScoreHeroProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const isLightTheme = resolvedTheme === "light";
  const [helpOpen, setHelpOpen] = useState(false);
  const [pagerWidth, setPagerWidth] = useState(0);
  const [activePage, setActivePage] = useState(0);
  const pagerRef = useRef<ScrollView>(null);
  const shareCardRef = useRef<View>(null);
  const [shareConsentVisible, setShareConsentVisible] = useState(false);

  const hasScore = score !== null && energyScores !== null;
  // A null score renders as "?" in the dial center and the overview bars.
  const displayedScore = hideScoreValue ? null : score;
  const accent = band?.color ?? "#7CC07C";
  const compactForeground = "#F8FAFC";
  const showCompactVNumberBranding = !showHeaderRow;
  // "V-Number" is deliberately not tokenized: it reads correctly under either
  // trademark (Vitality/Vigor both start with V), and QuickCheckInRow already
  // uses it verbatim.
  //
  // Same label with or without a score, so the ring heading doesn't change out
  // from under a signed-out or not-yet-assessed user.
  const resolvedCompactTitle = compactTitle ?? "Your V-Number™";

  // Placeholder rings (3 empty rings) for the not-yet-tracked state.
  const placeholderCategories = useMemo(
    () => summarizeVitalityCategoryScores({}),
    [],
  );
  const ringCategories = hasScore ? categories : placeholderCategories;

  const breakdownPages = useMemo(() => {
    if (!hasScore || !energyScores) return [];
    return categories.map((category) => {
      const config = vitalityTrendCategoryConfig[category.key];
      const metrics = config.metricOrder.map((metricKey) => ({
        key: metricKey,
        label: flattenLabel(energyLabelMap[metricKey]),
        value: energyScores[metricKey],
      }));
      return { category, metrics };
    });
  }, [categories, energyScores, hasScore]);
  const showCompactOverviewBarsPage = showCompactVNumberBranding && hasScore;

  const handleLayout = (event: LayoutChangeEvent) => {
    setPagerWidth(event.nativeEvent.layout.width);
  };

  const handleMomentumEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (pagerWidth <= 0) return;
    setActivePage(Math.round(event.nativeEvent.contentOffset.x / pagerWidth));
  };

  const goToPage = (index: number) => {
    setActivePage(index);
    if (pagerWidth > 0) {
      pagerRef.current?.scrollTo({ x: index * pagerWidth, animated: true });
    }
  };

  const overallRingConfig = showCompactVNumberBranding
    ? COMPACT_RING_VARIANT === "original"
      ? {
          gradient: vitalityBarGradients.vitality,
          max: MAX_TOTAL_SCORE,
          renderMode: "ticks" as const,
          tickCount: MAX_TOTAL_SCORE,
          trackColor: OVERALL_RING_TRACK_ORIGINAL,
          value: score,
        }
        : {
          boxBorderColor: OVERALL_RING_BOX_BORDER,
          gradient: OVERALL_RING_COLORS,
          max: MAX_TOTAL_SCORE,
          renderMode: "ticks" as const,
          showScaleMarks: true,
          tickCount: COMPACT_RING_VARIANT === "bars" ? 60 : MAX_TOTAL_SCORE,
          tickVariant: COMPACT_RING_VARIANT,
          tipColor:
            COMPACT_RING_VARIANT === "dots"
              ? OVERALL_RING_TIP_DOTS
              : COMPACT_RING_VARIANT === "boxes"
                ? undefined
                : compactOverallRingTipColor,
          trackColor: OVERALL_RING_INACTIVE,
          value: score,
        }
    : undefined;
  const reassessButton = showCompactVNumberBranding ? (
    <View style={styles.compactActionRow}>
      <Pressable
        accessibilityRole="button"
        onPress={onStartTracking}
        style={styles.reassessButton}
        testID="vitality-hero-reassess"
      >
        <RefreshCw color="#F8FAFC" size={19} strokeWidth={2.4} />
        <Text style={styles.reassessLabel}>Re-Assess</Text>
      </Pressable>
      {!onCompactClose ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share your ${TRADEMARK_NAME}`}
          onPress={() => setShareConsentVisible(true)}
          style={styles.reassessButton}
          testID="vitality-hero-share"
        >
          <Share2 color="#F8FAFC" size={19} strokeWidth={2.4} />
          <Text style={styles.reassessLabel}>Share</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  const pageCount = hasScore
    ? 1 + (showCompactOverviewBarsPage ? 1 : 0) + breakdownPages.length
    : 0;
  const tabs = hasScore
    ? [
        "Overall",
        ...breakdownPages.map(({ category }) => category.shortLabel),
      ]
    : [];
  return (
    <View
      style={[
        styles.shell,
        showCompactVNumberBranding
          ? styles.shellCompact
          : { borderColor: hasScore ? accent : "#CDE2C9" },
        flat ? styles.shellFlat : null,
      ]}
    >
      {showCompactVNumberBranding && !flat ? (
        <LinearGradient
          colors={[
            "rgba(15, 32, 16, 0.95)",
            "rgba(12, 24, 12, 0.98)",
            "rgba(6, 10, 6, 1)",
          ]}
          end={{ x: 0.92, y: 1 }}
          pointerEvents="none"
          start={{ x: 0.08, y: 0 }}
          style={styles.compactBackdrop}
        />
      ) : null}
      {showHeaderRow ? (
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <Image
              source={vitalityScoreLogo}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
            <View style={styles.brandCopy}>
              <Text style={styles.brandTitle}>{BRAND_TITLE}</Text>
              <Text style={styles.brandSubtitle}>
                {hasScore
                  ? (savedAtLabel ?? "Your latest check-in")
                  : "Your masculine vitality, at a glance"}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                helpOpen
                  ? `Hide ${TRADEMARK_NAME} details`
                  : `Learn more about ${TRADEMARK_NAME}`
              }
              onPress={() => setHelpOpen((open) => !open)}
              hitSlop={8}
              style={styles.learnMoreButton}
              testID="vitality-hero-learn-more"
            >
              <Text style={styles.learnMoreLabel}>
                {helpOpen ? "Hide details" : "Learn more"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`How the ${TRADEMARK_NAME} works`}
              onPress={() => setHelpOpen((open) => !open)}
              hitSlop={8}
              style={styles.helpButton}
              testID="vitality-hero-help"
            >
              {helpOpen ? (
                <X color="#7CC07C" size={18} strokeWidth={2.4} />
              ) : (
                <HelpCircle color="#7CC07C" size={20} strokeWidth={2.2} />
              )}
            </Pressable>
          </View>
        </View>
      ) : null}

      {showHeaderRow && helpOpen ? (
        <View style={styles.helpPanel} testID="vitality-hero-help-panel">
          {howItWorksBullets.map((bullet) => (
            <View key={bullet} style={styles.helpRow}>
              <View style={styles.helpDot} />
              <Text style={styles.helpText}>{bullet}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={accent} />
        </View>
      ) : hasScore ? (
        <>
          {showCompactVNumberBranding ? null : (
            <View style={styles.tabRow}>
              {tabs.map((label, index) => {
                const selected = activePage === index;
                return (
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    key={label}
                    onPress={() => goToPage(index)}
                    style={[styles.tabChip, selected && styles.tabChipSelected]}
                    testID={`vitality-hero-tab-${index}`}
                  >
                    <Text
                      style={[
                        styles.tabLabel,
                        selected && styles.tabLabelSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View onLayout={handleLayout}>
            <ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleMomentumEnd}
              scrollEventThrottle={16}
            >
              <View
                style={[
                  styles.page,
                  styles.overviewPage,
                  showCompactVNumberBranding
                    ? styles.overviewPageCompact
                    : null,
                  pagerWidth ? { width: pagerWidth } : null,
                ]}
                testID="vitality-hero-page-overview"
              >
                {showCompactVNumberBranding ? (
                  <View style={styles.compactMetaRow}>
                    {onCompactClose ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Share your ${TRADEMARK_NAME}`}
                        onPress={() => setShareConsentVisible(true)}
                        hitSlop={8}
                        style={styles.shareButtonInline}
                        testID="vitality-hero-share"
                      >
                        <Share2 color={compactForeground} size={16} strokeWidth={2.4} />
                      </Pressable>
                    ) : (
                      <View style={styles.compactMetaSpacer} />
                    )}
                    <View style={styles.compactMetaDateWrap}>
                      <Text style={[styles.compactRingTitle, { color: compactForeground }]}>
                        {resolvedCompactTitle}
                      </Text>
                    </View>
                    {onCompactClose ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Close ${TRADEMARK_NAME}`}
                        onPress={onCompactClose}
                        hitSlop={8}
                        style={styles.compactCloseButton}
                        testID="vitality-hero-close"
                      >
                        <X color={compactForeground} size={16} strokeWidth={2.4} />
                      </Pressable>
                    ) : (
                      <View style={styles.compactMetaSpacer} />
                    )}
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Share your ${TRADEMARK_NAME}`}
                    onPress={() => setShareConsentVisible(true)}
                    hitSlop={8}
                    style={styles.shareButton}
                    testID="vitality-hero-share"
                  >
                    <Share2 color="#F8FAFC" size={18} strokeWidth={2.4} />
                  </Pressable>
                )}
                <VitalityRingSummary
                  animated
                  categoryGradients={
                    showCompactVNumberBranding
                      ? compactCategoryGradients
                      : undefined
                  }
                  categoryTrackColors={
                    showCompactVNumberBranding
                      ? defaultCompactRingTrackColors
                      : undefined
                  }
                  caption={
                    showCompactVNumberBranding
                      ? null
                      : (band?.label ?? "Latest score")
                  }
                  categories={ringCategories}
                  centerFill={
                    showCompactVNumberBranding ? "transparent" : undefined
                  }
                  centerTextColor={isLightTheme ? "#0F140E" : undefined}
                  centerMutedTextColor={isLightTheme ? "#3E493B" : undefined}
                  dialFooter={reassessButton}
                  dialHeader={
                    showCompactVNumberBranding && savedAtLabel ? (
                      <View style={styles.compactRingHeader}>
                        <Text style={[styles.totalSubtitle, { color: compactForeground }]}>
                          {savedAtLabel}
                        </Text>
                      </View>
                    ) : null
                  }
                  overallRing={overallRingConfig}
                  score={displayedScore}
                  showLegend={!showCompactVNumberBranding}
                  size={showCompactVNumberBranding ? compactRingSize : 206}
                  testID="vitality-hero-rings"
                />

                {showCompactVNumberBranding ? null : (
                  <View style={styles.totalBlock}>
                    <View style={styles.totalHeader}>
                      <View style={styles.totalCopy}>
                        <Text style={styles.totalLabel}>Last Assessed V-Number™</Text>
                        {savedAtLabel ? (
                          <Text style={styles.totalSubtitle}>
                            {savedAtLabel}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <View
                      style={[
                        styles.totalTrack,
                        { backgroundColor: vitalityBarIconTints.vitality },
                      ]}
                    >
                      <LinearGradient
                        colors={[
                          vitalityBarGradients.vitality[1],
                          vitalityBarGradients.vitality[0],
                        ]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[
                          styles.totalFill,
                          {
                            width: `${clampRatio(displayedScore, MAX_TOTAL_SCORE) * 100}%`,
                          },
                        ]}
                      />
                      <View style={styles.totalPill}>
                        <Text style={styles.totalPillValue}>
                          {displayedScore ?? "?"}/{MAX_TOTAL_SCORE}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </View>

              {showCompactOverviewBarsPage ? (
                <View
                  style={[
                    styles.page,
                    pagerWidth ? { width: pagerWidth } : null,
                  ]}
                  testID="vitality-hero-page-overview-bars"
                >
                  <VitalityOverviewBars
                    animated
                    categories={categories}
                    score={displayedScore}
                    scoreLabel="V-Number™"
                    scorePosition="bottom"
                    trackTone="dark"
                    testIDPrefix="vitality-hero-overview"
                    title={`${VITALITY_WORD} Domain Overview`}
                    titleColor="#F8FAFC"
                  />
                </View>
              ) : null}

              {breakdownPages.map(({ category, metrics }) => {
                const categoryRatio = clampRatio(category.value, category.max);
                const CategoryIcon = vitalityBarIcons[category.key];

                return (
                  <View
                    key={category.key}
                    style={[
                      styles.page,
                      styles.breakdownPage,
                      pagerWidth ? { width: pagerWidth } : null,
                    ]}
                    testID={`vitality-hero-page-${category.key}`}
                  >
                    <View
                      style={[
                        styles.pageHeader,
                        showCompactVNumberBranding
                          ? styles.pageHeaderCentered
                          : null,
                      ]}
                    >
                      {showCompactVNumberBranding ? (
                        <View
                          accessibilityLabel={`${category.label} score`}
                          accessibilityRole="progressbar"
                          accessibilityValue={{
                            min: 0,
                            max: category.max,
                            now: category.value ?? 0,
                            text:
                              category.value === null
                                ? `Not rated out of ${category.max}`
                                : `${category.value} of ${category.max}`,
                          }}
                          style={styles.pageHeaderBar}
                        >
                          <LinearGradient
                            colors={vitalityBarTrackGradients[category.key]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.pageHeaderBarTrackBase}
                          />
                          <LinearGradient
                            colors={[
                              vitalityBarGradients[category.key][1],
                              vitalityBarGradients[category.key][0],
                            ]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[
                              styles.pageHeaderBarFill,
                              {
                                width: `${categoryRatio * 100}%`,
                              },
                            ]}
                          />
                          <View style={styles.pageHeaderBarContent}>
                            <View style={styles.pageHeaderBarLead}>
                              <View
                                style={[
                                  styles.pageHeaderBarIconBadge,
                                  {
                                    backgroundColor:
                                      vitalityBarIconTints[category.key],
                                    borderColor:
                                      vitalityBarGradients[category.key][0],
                                  },
                                ]}
                              >
                                <CategoryIcon
                                  color={vitalityBarGradients[category.key][1]}
                                  size={18}
                                  strokeWidth={2.1}
                                />
                              </View>
                              <Text
                                numberOfLines={1}
                                style={styles.pageHeaderBarTitle}
                              >
                                {category.label}
                              </Text>
                            </View>
                            <View style={styles.pageHeaderBarPill}>
                              <Text style={styles.pageHeaderBarPillText}>
                                {category.value ?? "—"}/{category.max}
                              </Text>
                            </View>
                          </View>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.pageTitle}>{category.label}</Text>
                          <View
                            style={[
                              styles.pagePill,
                              { backgroundColor: category.tint },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pagePillText,
                                { color: category.color },
                              ]}
                            >
                              {category.value ?? "—"}/{category.max}
                            </Text>
                          </View>
                        </>
                      )}
                    </View>
                    {metrics.map((metric, index) => {
                      const metricRatio = clampRatio(metric.value, METRIC_MAX);
                      const showDivider =
                        showCompactVNumberBranding &&
                        index < metrics.length - 1;

                      return (
                        <View
                          key={metric.key}
                          style={
                            showCompactVNumberBranding
                              ? styles.metricRowGroupCompact
                              : null
                          }
                        >
                          <View
                            style={[
                              styles.metricRow,
                              showCompactVNumberBranding
                                ? styles.metricRowCompact
                                : null,
                            ]}
                          >
                            <Text
                              style={[
                                styles.metricLabel,
                                showCompactVNumberBranding
                                  ? styles.metricLabelCompact
                                  : null,
                              ]}
                              numberOfLines={2}
                            >
                              {metric.label}
                            </Text>
                            <View
                              style={[
                                styles.metricBarWrap,
                                showCompactVNumberBranding
                                  ? styles.metricBarWrapCompact
                                  : null,
                              ]}
                            >
                              <View
                                accessibilityLabel={`${metric.label} score`}
                                accessibilityRole="progressbar"
                                accessibilityValue={{
                                  min: 0,
                                  max: METRIC_MAX,
                                  now: metric.value ?? 0,
                                  text:
                                    metric.value === null
                                      ? `Not rated out of ${METRIC_MAX}`
                                      : `${metric.value} of ${METRIC_MAX}`,
                                }}
                                style={[
                                  styles.metricTrack,
                                  showCompactVNumberBranding
                                    ? styles.metricTrackCompact
                                    : { backgroundColor: category.tint },
                                ]}
                              >
                                {showCompactVNumberBranding ? (
                                  <LinearGradient
                                    colors={
                                      vitalityBarTrackGradients[category.key]
                                    }
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.metricTrackBase}
                                  />
                                ) : null}
                                <LinearGradient
                                  colors={[
                                    vitalityBarGradients[category.key][1],
                                    vitalityBarGradients[category.key][0],
                                  ]}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 0 }}
                                  style={[
                                    styles.metricFill,
                                    {
                                      width: `${metricRatio * 100}%`,
                                    },
                                  ]}
                                />
                              </View>
                              <Text style={styles.metricValue}>
                                {metric.value ?? "—"}/{METRIC_MAX}
                              </Text>
                            </View>
                          </View>
                          {showDivider ? (
                            <View style={styles.metricDivider} />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                );
              })}

            </ScrollView>
          </View>

          <View style={styles.dotsRow}>
            {Array.from({ length: pageCount }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      activePage === index ? palette.accent : "#C9C2B1",
                  },
                ]}
              />
            ))}
          </View>
          {/* Off-screen card snapshotted to a PNG when the user taps Share. */}
          <View style={styles.shareCardHost} pointerEvents="none">
            <VitalityShareCard
              ref={shareCardRef}
              band={band}
              categories={categories}
              energyScores={energyScores}
              score={score}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.ringBlock}>
            <VitalityRingSummary
              animated
              categoryGradients={
                showCompactVNumberBranding
                  ? compactCategoryGradients
                  : undefined
              }
              categoryTrackColors={
                showCompactVNumberBranding
                  ? defaultCompactRingTrackColors
                  : undefined
              }
              caption={showCompactVNumberBranding ? null : "No score yet"}
              categories={ringCategories}
              centerFill={
                showCompactVNumberBranding ? "transparent" : undefined
              }
              centerTextColor={isLightTheme ? "#0F140E" : undefined}
              centerMutedTextColor={isLightTheme ? "#3E493B" : undefined}
              dialFooter={null}
              dialHeader={
                showCompactVNumberBranding ? (
                  // Matches the scored ring's heading so the label is stable for a
                  // signed-out or not-yet-assessed user.
                  <Text style={[styles.compactRingTitle, { color: compactForeground }]}>
                    {resolvedCompactTitle}
                  </Text>
                ) : null
              }
              overallRing={overallRingConfig}
              score={score}
              showLegend={false}
              size={showCompactVNumberBranding ? compactRingSize : 206}
              testID="vitality-hero-rings"
            />
          </View>

          <View style={styles.emptyBlock}>
            {showEmptyDescription ? (
              <Text style={styles.emptyCopy}>
                See where your sexual, mental, and physical vitality stand —
                answer 10 quick questions to get your first score.
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={onStartTracking}
              style={[
                styles.primaryButton,
                { backgroundColor: palette.primary },
              ]}
              testID="vitality-hero-start"
            >
              <Text
                style={[styles.primaryButtonLabel, { color: palette.surface }]}
              >
                {authenticated
                  ? "Start Tracking Now"
                  : "Get your V-Number™"}
              </Text>
            </Pressable>
          </View>
        </>
      )}
      <VitalityShareConsentModal
        onCancel={() => setShareConsentVisible(false)}
        onDownloadImage={() => { setShareConsentVisible(false); void downloadVitalityScoreImage(shareCardRef); }}
        onDownloadPdf={() => { setShareConsentVisible(false); void downloadVitalityScorePdf(shareCardRef); }}
        onEmail={() => { setShareConsentVisible(false); void emailVitalityScoreImage(shareCardRef); }}
        visible={shareConsentVisible}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: "100%",
    position: "relative",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: "rgba(124, 192, 124, 0.14)",
    backgroundColor: "#0A0F09",
    padding: 18,
    gap: 16,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  compactBackdrop: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 28,
  },
  shellCompact: {
    borderWidth: 1,
    borderColor: "rgba(124, 192, 124, 0.28)",
    backgroundColor: "#0B100A",
    paddingTop: 10,
    shadowColor: "#7CC07C",
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  shellFlat: {
    borderWidth: 0,
    backgroundColor: "transparent",
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  brandLogo: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  brandCopy: {
    flex: 1,
    gap: 2,
  },
  brandTitle: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "900",
  },
  brandSubtitle: {
    color: "#B6BEAB",
    fontSize: 13,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  learnMoreButton: {
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(150, 205, 150, 0.35)",
    backgroundColor: "rgba(12, 22, 12, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  learnMoreLabel: {
    color: "#7CC07C",
    fontSize: 13,
    fontWeight: "800",
  },
  helpButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(12, 22, 12, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(150, 205, 150, 0.35)",
  },
  helpPanel: {
    borderRadius: 18,
    backgroundColor: "rgba(13, 24, 13, 0.96)",
    borderWidth: 1,
    borderColor: "rgba(150, 205, 150, 0.3)",
    padding: 14,
    gap: 10,
  },
  helpRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  helpDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    marginTop: 6,
    backgroundColor: "#7CC07C",
  },
  helpText: {
    flex: 1,
    color: "#D9E4CC",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  loadingBlock: {
    paddingVertical: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  ringBlock: {
    alignItems: "center",
  },
  compactRingHeader: {
    alignItems: "center",
    // Tightened from 4 so the larger title sits closer to the ring below it.
    gap: 1,
  },
  compactRingTitle: {
    color: "#F8FAFC",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 29,
    paddingTop: 1,
    textAlign: "center",
  },
  reassessButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(124, 192, 124, 0.28)",
    backgroundColor: "rgba(12, 22, 12, 0.9)",
    paddingHorizontal: 24,
  },
  compactActionRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  reassessLabel: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "800",
  },
  poweredByRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    display: "none",
  },
  poweredByLabel: {
    color: "#AFC6DE",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  poweredByLogo: {
    width: 26,
    height: 26,
    borderRadius: 8,
  },
  tabRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  tabChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(75, 92, 75, 0.7)",
    backgroundColor: "rgba(8, 13, 8, 0.75)",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabChipSelected: {
    borderColor: "rgba(150, 205, 150, 0.44)",
    backgroundColor: "rgba(18, 34, 18, 0.92)",
  },
  tabLabel: {
    color: "#B6BEAB",
    fontSize: 13,
    fontWeight: "700",
  },
  tabLabelSelected: {
    color: "#F8FAFC",
  },
  page: {
    paddingVertical: 4,
    // Horizontal inset instead of a flex gap: pagingEnabled snaps to multiples
    // of the pager width, so real gaps between pages would drift the snap points.
    paddingHorizontal: 10,
    gap: 14,
    justifyContent: "center",
  },
  overviewPage: {
    alignItems: "center",
    position: "relative",
  },
  // Pages stretch to the tallest slide, so categories with fewer questions
  // would float mid-page; pin their header to the top instead.
  breakdownPage: {
    justifyContent: "flex-start",
  },
  overviewPageCompact: {
    paddingTop: 2,
    gap: 6,
  },
  compactMetaRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 38,
    paddingTop: 0,
    paddingBottom: 4,
    marginBottom: 4,
  },
  compactMetaSpacer: {
    width: 40,
    height: 40,
  },
  compactMetaDateWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 38,
  },
  compactCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(124, 192, 124, 0.28)",
    backgroundColor: "rgba(12, 22, 12, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  shareButton: {
    position: "absolute",
    top: 4,
    right: 4,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(124, 192, 124, 0.28)",
    backgroundColor: "rgba(12, 22, 12, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  shareButtonInline: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(124, 192, 124, 0.28)",
    backgroundColor: "rgba(12, 22, 12, 0.9)",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    paddingTop: 1,
  },
  shareCardHost: {
    position: "absolute",
    left: -9999,
    top: 0,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageHeaderCentered: {
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  pageTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "800",
  },
  pageHeaderBar: {
    width: "100%",
    minHeight: 58,
    borderRadius: 20,
    overflow: "hidden",
  },
  pageHeaderBarTrackBase: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  pageHeaderBarFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 20,
  },
  pageHeaderBarContent: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageHeaderBarLead: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  pageHeaderBarIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  pageHeaderBarTitle: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },
  pageHeaderBarPill: {
    borderRadius: 999,
    backgroundColor: "#050505",
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pageHeaderBarPillText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  pageTitleCentered: {
    textAlign: "center",
  },
  pagePill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pagePillText: {
    fontSize: 14,
    fontWeight: "800",
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metricRowCompact: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 8,
  },
  metricRowGroupCompact: {
    gap: 10,
  },
  metricDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "rgba(148, 163, 184, 0.24)",
  },
  metricLabel: {
    flex: 1,
    color: "#D9E4CC",
    fontSize: 13,
    fontWeight: "700",
  },
  metricLabelCompact: {
    flex: 0,
    fontSize: 14,
  },
  metricBarWrap: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metricBarWrapCompact: {
    width: "100%",
    gap: 12,
  },
  metricTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    overflow: "hidden",
  },
  metricTrackCompact: {
    backgroundColor: "#1D281E",
  },
  metricTrackBase: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
  },
  metricFill: {
    height: "100%",
    borderRadius: 999,
  },
  metricValue: {
    width: 44,
    textAlign: "right",
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "800",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  totalBlock: {
    gap: 8,
    width: "100%",
  },
  totalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  totalCopy: {
    flex: 1,
    gap: 4,
    alignItems: "center",
  },
  totalLabel: {
    color: "#D9E4CC",
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },
  totalSubtitle: {
    color: "#AFC6DE",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  totalTrack: {
    width: "100%",
    height: 36,
    borderRadius: 999,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "flex-end",
    paddingRight: 5,
  },
  totalFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  totalPill: {
    borderRadius: 999,
    backgroundColor: "#050505",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  totalPillValue: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  emptyBlock: {
    gap: 14,
    alignItems: "center",
  },
  emptyCopy: {
    color: "#D9E4CC",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    textAlign: "center",
  },
  primaryButton: {
    width: "100%",
    minHeight: 52,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonLabel: {
    fontSize: 16,
    fontWeight: "800",
  },
});
