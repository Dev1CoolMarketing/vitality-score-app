import dayjs from "dayjs";
import { Check, ChevronDown, ChevronRight, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { LineChart } from "react-native-gifted-charts";

import HabitsTrendDashboard, {
  type HabitTrendRangeKey,
} from "@/components/trends/HabitsTrendDashboard";
import VitalityOverviewBars from "@/components/vitality/VitalityOverviewBars";
import type { HormoneLog } from "@/lib/api/hormoneLogs";
import { useAppTheme } from "@/hooks/useAppTheme";
import { VITALITY_WORD_LC } from "@/lib/branding";
import {
  DEFAULT_LIFESTYLE_GOALS,
  type LifestyleGoals,
} from "@/lib/careTracking";
import type { AppPalette } from "@/lib/theme/appTheme";
import {
  buildCompletedVitalityAssessments,
  buildTrendSeries,
  buildVitalityScoreTrendData,
  getTrendEntryDayCount,
  type SharedTrackingRangeKey,
} from "@/lib/trackingOverview";
import {
  buildEnergyScoresFromLog,
  summarizeVitalityCategoryScores,
  vitalityTrendCategoryConfig,
  type VitalityTrendCategoryKey,
} from "@/lib/vitality";

type VitalityScoreOverTimeProps = {
  goals?: LifestyleGoals;
  logs: HormoneLog[];
  onOpenAssessmentTimeline: (range: SharedTrackingRangeKey) => void;
};

type TrendViewOptionKey = "score" | "breakdown" | "habits";
type TrendRangeState = Record<TrendViewOptionKey, SharedTrackingRangeKey>;

// `title` is what fits the compact header row; `label` is the fuller phrasing
// the picker lists.
const viewOptions: {
  key: TrendViewOptionKey;
  title: string;
  label: string;
}[] = [
  {
    key: "score",
    title: "Your V-Number™ Over Time",
    label: "Your V-Number™ Over Time",
  },
  {
    key: "breakdown",
    title: "Domain Breakdown History",
    label: "Domain Breakdown History",
  },
  { key: "habits", title: "Habits", label: "Habit Trends" },
];

const rangeOptions: { key: SharedTrackingRangeKey; label: string }[] = [
  { key: "3m", label: "Last 3 Months" },
  { key: "6m", label: "Last 6 Months" },
  { key: "year", label: "Last 12 Months" },
];

const habitRangeOptions: { key: HabitTrendRangeKey; label: string }[] = [
  { key: "week", label: "Last 7 Days" },
  { key: "month", label: "Last 30 Days" },
];

// Chart fill/line green; readable in both themes. Text tones come from the
// palette so they track the theme preference.
const ACCENT = "#16A34A";
const Y_AXIS_LABEL_WIDTH = 32;
const SCORE_BUBBLE_WIDTH = 56;

type AssessmentTrendIndicator = {
  direction: "down" | "up";
  value: string;
};

const formatScoreDelta = (value: number | null) => {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded} pts`;
};

const buildAssessmentTrendIndicator = (
  currentValue: number | null,
  previousValue: number | null,
) => {
  if (currentValue === null || previousValue === null) {
    return null;
  }

  const delta = Number((currentValue - previousValue).toFixed(1));
  if (Math.abs(delta) < 0.05) {
    return null;
  }

  const absoluteDelta = Math.abs(delta);
  return {
    direction: delta > 0 ? "up" : "down",
    value: Number.isInteger(absoluteDelta)
      ? String(absoluteDelta)
      : absoluteDelta.toFixed(1),
  } satisfies AssessmentTrendIndicator;
};

// Text tones, not the raw ACCENT fill: the delta now renders at 15pt in the meta
// row, below the large-text contrast exemption the old 36pt stat block relied on.
const getScoreDeltaColor = (value: number | null, palette: AppPalette) => {
  if (value === null || Math.round(value) === 0) return palette.text;
  return Math.round(value) > 0 ? palette.successText : palette.dangerText;
};

export default function VitalityScoreOverTime({
  goals = DEFAULT_LIFESTYLE_GOALS,
  logs,
  onOpenAssessmentTimeline,
}: VitalityScoreOverTimeProps) {
  const { width } = useWindowDimensions();
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [cardWidth, setCardWidth] = useState<number | null>(null);
  const [view, setView] = useState<TrendViewOptionKey>("score");
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [habitRange, setHabitRange] = useState<HabitTrendRangeKey>("week");
  // Each view remembers its own window: the habit cards default to a shorter
  // span than the score chart, so a shared range fought both.
  const [ranges, setRanges] = useState<TrendRangeState>({
    score: "year",
    breakdown: "year",
    habits: "3m",
  });
  const range = ranges[view];

  const trend = useMemo(
    () => buildVitalityScoreTrendData(logs, range),
    [logs, range],
  );
  const breakdownSeries = useMemo(() => {
    const sortedLogs = [...logs].sort(
      (a, b) => new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime(),
    );
    return buildTrendSeries(sortedLogs, range, "breakdown");
  }, [logs, range]);
  const breakdownEntryDayCount = useMemo(
    () => getTrendEntryDayCount(breakdownSeries),
    [breakdownSeries],
  );
  const completedAssessments = useMemo(
    () => buildCompletedVitalityAssessments(logs),
    [logs],
  );
  const latestAssessment = completedAssessments[0] ?? null;
  const previousAssessment = completedAssessments[1] ?? null;
  const latestAssessmentCategories = useMemo(
    () =>
      latestAssessment
        ? summarizeVitalityCategoryScores(
            buildEnergyScoresFromLog(latestAssessment.log),
          )
        : [],
    [latestAssessment],
  );
  const previousAssessmentCategories = useMemo(
    () =>
      previousAssessment
        ? summarizeVitalityCategoryScores(
            buildEnergyScoresFromLog(previousAssessment.log),
          )
        : [],
    [previousAssessment],
  );
  const latestAssessmentTrendIndicators = useMemo(
    () =>
      latestAssessmentCategories.reduce<
        Partial<Record<VitalityTrendCategoryKey, AssessmentTrendIndicator>>
      >((indicators, category) => {
        const previousCategory = previousAssessmentCategories.find(
          (entry) => entry.key === category.key,
        );
        const deltaIndicator = buildAssessmentTrendIndicator(
          category.value,
          previousCategory?.value ?? null,
        );

        if (deltaIndicator) {
          indicators[category.key] = deltaIndicator;
        }

        return indicators;
      }, {}),
    [latestAssessmentCategories, previousAssessmentCategories],
  );

  // Measure the card rather than the window: on wide web the Trends screen
  // renders this inside a 50%-width column, so window width overflowed it.
  const chartWidth = Math.max(
    Math.min(cardWidth ?? width - 36, 680) - Y_AXIS_LABEL_WIDTH,
    244,
  );
  // Rules tinted for the light canvas vanish entirely on the near-black dark
  // background (the default theme), so the grid has to follow the resolved theme.
  const chartRulesColor =
    resolvedTheme === "dark" ? "rgba(242,238,227,0.12)" : "rgba(15,20,14,0.08)";
  const points = trend.series.points;
  const filledBucketCount = points.filter(
    (point) => typeof point.value === "number",
  ).length;
  const lastFilledIndex = (() => {
    for (let index = points.length - 1; index >= 0; index -= 1) {
      if (typeof points[index].value === "number") return index;
    }
    return -1;
  })();
  const latestBucketScore =
    lastFilledIndex >= 0 ? Math.round(points[lastFilledIndex].value ?? 0) : null;

  const chartData = points.map((point, index) => {
    const isLatestPoint = index === lastFilledIndex;

    return {
      value: point.value,
      label: point.label,
      hideDataPoint: !isLatestPoint,
      ...(isLatestPoint
        ? {
            dataPointColor: ACCENT,
            dataPointRadius: 5,
            dataPointLabelComponent: () => (
              <View
                style={styles.scoreBubbleWrap}
                testID="trends-vitality-latest-badge"
              >
                <View style={styles.scoreBubble}>
                  <Text style={styles.scoreBubbleLabel}>{latestBucketScore}</Text>
                </View>
                <View style={styles.scoreBubbleTail} />
              </View>
            ),
            dataPointLabelShiftY: -52,
            dataPointLabelShiftX: -(SCORE_BUBBLE_WIDTH / 2),
          }
        : null),
    };
  });

  const yearSegments = useMemo(() => {
    const segments: { year: string; monthCount: number }[] = [];
    for (const point of points) {
      const year = point.dateKey.slice(0, 4);
      const lastSegment = segments[segments.length - 1];
      if (lastSegment && lastSegment.year === year) {
        lastSegment.monthCount += 1;
      } else {
        segments.push({ year, monthCount: 1 });
      }
    }
    return segments;
  }, [points]);

  const selectedViewLabel =
    viewOptions.find((option) => option.key === view)?.label ?? view;
  const selectedViewTitle =
    viewOptions.find((option) => option.key === view)?.title ?? selectedViewLabel;
  const selectedRangeLabel =
    view === "habits"
      ? habitRangeOptions.find((option) => option.key === habitRange)?.label ??
        habitRange
      : rangeOptions.find((option) => option.key === range)?.label ?? range;
  const habitRangeSpanLabel = useMemo(() => {
    const end = dayjs();
    const start = end.subtract(habitRange === "week" ? 6 : 29, "day");
    return `${start.format("MMM D")} – ${end.format("MMM D, YYYY")}`;
  }, [habitRange]);
  const hasAssessments = trend.assessmentCount > 0;

  return (
    <View
      onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}
      style={styles.screen}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Select trend section (currently ${selectedViewLabel})`}
        onPress={() => setViewMenuOpen(true)}
        style={styles.titleTrigger}
        testID="trends-view-dropdown"
      >
        <Text numberOfLines={1} style={styles.titleTriggerLabel}>
          {selectedViewTitle}
        </Text>
        <ChevronDown color={palette.text} size={22} />
      </Pressable>

      {view === "breakdown" ? (
        <View style={styles.legendRow}>
          {breakdownSeries.map((series) => {
            const categoryConfig =
              series.key in vitalityTrendCategoryConfig
                ? vitalityTrendCategoryConfig[
                    series.key as VitalityTrendCategoryKey
                  ]
                : null;

            return (
              <View key={series.key} style={styles.legendItem}>
                <View style={styles.legendSwatch}>
                  <View
                    style={[
                      styles.legendSwatchLine,
                      { backgroundColor: series.color },
                    ]}
                  />
                  <View
                    style={[
                      styles.legendSwatchDot,
                      { backgroundColor: series.color },
                    ]}
                  />
                </View>
                <Text style={styles.legendLabel}>
                  {categoryConfig?.shortLabel ?? series.label}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.chartRangeControl}>
        {view !== "breakdown" ? (
          <Pressable
            accessibilityLabel={`Select range (currently ${selectedRangeLabel})`}
            accessibilityRole="button"
            onPress={() => setRangeMenuOpen(true)}
            style={[styles.compactDropdown, styles.dateDropdown]}
            testID="trends-range-dropdown"
          >
            <View style={styles.dateDropdownHeader}>
              <Text
                numberOfLines={1}
                style={[styles.compactDropdownLabel, styles.dateDropdownLabel]}
              >
                {selectedRangeLabel}
              </Text>
              <ChevronDown color={palette.textMuted} size={18} />
            </View>
            <Text style={styles.compactContextSpan} testID="trends-range-span-label">
              {view === "habits" ? habitRangeSpanLabel : trend.spanLabel}
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.compactContextSpan} testID="trends-range-span-label">
            {trend.spanLabel}
          </Text>
        )}
      </View>

      {view === "score" ? (
        <View
          accessible
          accessibilityLabel={`${trend.assessmentCount} ${
            trend.assessmentCount === 1 ? "assessment" : "assessments"
          }, ${formatScoreDelta(trend.delta90Days)} vs last 90 days`}
          style={styles.metaRow}
        >
          <Text style={styles.metaCount} testID="trends-vitality-assessment-count">
            {trend.assessmentCount}
          </Text>
          <Text style={styles.metaCaption}>
            {trend.assessmentCount === 1 ? "assessment" : "assessments"}
          </Text>
          <Text style={styles.metaSeparator}>·</Text>
          <Text
            style={[
              styles.metaValue,
              { color: getScoreDeltaColor(trend.delta90Days, palette) },
            ]}
            testID="trends-vitality-90d-delta"
          >
            {formatScoreDelta(trend.delta90Days)}
          </Text>
          <Text style={styles.metaCaption}>vs last 90 days</Text>
        </View>
      ) : null}

      {view === "habits" ? (
        <HabitsTrendDashboard
          chartWidth={chartWidth}
          goals={goals}
          logs={logs}
          range={habitRange}
          scorePoints={trend.series.points}
        />
      ) : (
      <View
        style={[
          styles.chartBlock,
          // The latest-score bubble is drawn 52pt above its data point, so the
          // score view alone needs the old clearance above the plot.
          view === "score" && styles.chartBlockScore,
        ]}
      >
        {view === "score" ? (
          <LineChart
            key={`vitality-score-over-time-${range}`}
            {...({ testID: "trends-vitality-score-chart" } as any)}
            areaChart
            curved
            color={ACCENT}
            data={chartData}
            disableScroll
            startFillColor={ACCENT}
            startOpacity={0.22}
            endFillColor={ACCENT}
            endOpacity={0.02}
            height={220}
            initialSpacing={8}
            endSpacing={20}
            maxValue={100}
            mostNegativeValue={0}
            noOfSections={4}
            rulesColor={chartRulesColor}
            rulesType="solid"
            spacing={Math.max(20, chartWidth / Math.max(points.length, 1))}
            thickness={3}
            width={chartWidth}
            xAxisLabelTextStyle={styles.chartXAxisLabel}
            xAxisThickness={0}
            yAxisLabelWidth={Y_AXIS_LABEL_WIDTH}
            yAxisTextStyle={styles.chartYAxisLabel}
            yAxisThickness={0}
          />
        ) : (
          <LineChart
            key={`vitality-domain-breakdown-${range}`}
            {...({ testID: "trends-domain-breakdown-chart" } as any)}
            dataSet={breakdownSeries.map((series) => ({
              data: series.points.map((point) => ({
                value:
                  typeof point.value === "number"
                    ? point.value * 10
                    : point.value,
                label: point.label,
              })),
              color: series.color,
              thickness: 2.5,
              curved: false,
              hideDataPoints: false,
              dataPointsColor: series.color,
              dataPointsRadius: 3.5,
            }))}
            disableScroll
            height={220}
            initialSpacing={8}
            endSpacing={20}
            maxValue={100}
            mostNegativeValue={0}
            noOfSections={4}
            rulesColor={chartRulesColor}
            rulesType="solid"
            spacing={Math.max(
              20,
              chartWidth /
                Math.max(breakdownSeries[0]?.points.length ?? 1, 1),
            )}
            width={chartWidth}
            xAxisLabelTextStyle={styles.chartXAxisLabel}
            xAxisThickness={0}
            yAxisLabelWidth={Y_AXIS_LABEL_WIDTH}
            yAxisTextStyle={styles.chartYAxisLabel}
            yAxisThickness={0}
          />
        )}
        {view === "score" && yearSegments.length > 0 ? (
          <View style={styles.yearBarRow}>
            {yearSegments.map((segment) => (
              <View
                key={segment.year}
                style={[styles.yearBar, { flex: segment.monthCount }]}
              >
                <Text style={styles.yearBarLabel}>{segment.year}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {view === "score" ? (
          !hasAssessments ? (
            <Text style={styles.inlineNote}>
              No completed assessments yet for this range.
            </Text>
          ) : filledBucketCount < 2 ? (
            <Text style={styles.inlineNote}>
              Your latest assessment is saved. Add another to start
              seeing a clearer score trend.
            </Text>
          ) : null
        ) : view !== "breakdown" ? null : breakdownEntryDayCount === 0 ? (
          <Text style={styles.inlineNote}>
            {`No ${VITALITY_WORD_LC} breakdown entries yet for this range.`}
          </Text>
        ) : breakdownEntryDayCount < 2 ? (
          <Text style={styles.inlineNote}>
            {`Your latest ${VITALITY_WORD_LC} check-in is saved. Add another entry to start seeing a clearer category breakdown trend.`}
          </Text>
        ) : null}
      </View>
      )}

      {view === "score" ? (
        <Pressable
          accessibilityRole="button"
          disabled={!hasAssessments}
          onPress={() => onOpenAssessmentTimeline(range)}
          style={[
            styles.timelineLink,
            !hasAssessments ? styles.timelineLinkDisabled : null,
          ]}
          testID="trends-vitality-summary-button"
        >
          <Text style={styles.timelineLinkLabel}>Show Assessment Timeline</Text>
          <ChevronRight color={palette.successText} size={16} />
        </Pressable>
      ) : view === "breakdown" ? (
        <View style={styles.assessmentBarsSection}>
          <View style={styles.assessmentHeaderRow}>
            <Text style={styles.assessmentHeaderTitle}>Latest Assessment</Text>
            <Text style={styles.assessmentHeaderDate}>
              {latestAssessment
                ? latestAssessment.takenAt.format("MMM D, YYYY")
                : "No check-ins yet"}
            </Text>
          </View>
          {latestAssessment ? (
            <VitalityOverviewBars
              categories={latestAssessmentCategories}
              rowDeltaIndicators={latestAssessmentTrendIndicators}
              score={null}
              showTotal={false}
              testIDPrefix="trends-assessment"
              trackTone="dark"
            />
          ) : (
            <Text style={styles.inlineNote}>
              {`Complete a ${VITALITY_WORD_LC} check-in to see your domain scores here.`}
            </Text>
          )}
        </View>
      ) : null}

      <Modal
        animationType="fade"
        onRequestClose={() => setViewMenuOpen(false)}
        transparent
        visible={viewMenuOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            onPress={() => setViewMenuOpen(false)}
            style={styles.modalBackdrop}
          />
          <View style={styles.dropdownMenuCard}>
            <View style={styles.dropdownMenuHeader}>
              <Text style={styles.dropdownMenuTitle}>Select trend</Text>
              <Pressable
                accessibilityLabel="Close trend menu"
                accessibilityRole="button"
                onPress={() => setViewMenuOpen(false)}
                style={styles.dropdownCloseButton}
              >
                <X color={palette.textMuted} size={16} />
              </Pressable>
            </View>
            {viewOptions.map((option) => {
              const selected = option.key === view;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option.key}
                  onPress={() => {
                    setView(option.key);
                    setViewMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected ? styles.dropdownMenuItemSelected : null,
                  ]}
                  testID={`trends-view-${option.key}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected ? styles.dropdownMenuItemLabelSelected : null,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {selected ? <Check color={palette.successText} size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setRangeMenuOpen(false)}
        transparent
        visible={rangeMenuOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            onPress={() => setRangeMenuOpen(false)}
            style={styles.modalBackdrop}
          />
          <View style={styles.dropdownMenuCard}>
            <View style={styles.dropdownMenuHeader}>
              <Text style={styles.dropdownMenuTitle}>Select date range</Text>
              <Pressable
                accessibilityLabel="Close date range menu"
                accessibilityRole="button"
                onPress={() => setRangeMenuOpen(false)}
                style={styles.dropdownCloseButton}
              >
                <X color={palette.textMuted} size={16} />
              </Pressable>
            </View>
            {(view === "habits" ? habitRangeOptions : rangeOptions).map((option) => {
              const selected =
                view === "habits" ? option.key === habitRange : option.key === range;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option.key}
                  onPress={() => {
                    if (view === "habits") {
                      setHabitRange(option.key as HabitTrendRangeKey);
                    } else {
                      setRanges((current) => ({
                        ...current,
                        [view]: option.key as SharedTrackingRangeKey,
                      }));
                    }
                    setRangeMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected ? styles.dropdownMenuItemSelected : null,
                  ]}
                  testID={`trends-range-${option.key}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected ? styles.dropdownMenuItemLabelSelected : null,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {selected ? <Check color={palette.successText} size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  screen: {
    gap: 12,
  },
  titleTrigger: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    maxWidth: "100%",
    minHeight: 44,
    paddingHorizontal: 4,
  },
  titleTriggerLabel: {
    color: palette.text,
    flexShrink: 1,
    fontSize: 27,
    fontWeight: "500",
    letterSpacing: -0.54,
    lineHeight: 36,
    textAlign: "center",
  },
  chartRangeControl: {
    alignItems: "center",
    gap: 3,
  },
  compactDropdown: {
    alignItems: "center",
    backgroundColor: palette.surfaceInset,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dateDropdown: {
    alignItems: "stretch",
    width: 230,
  },
  dateDropdownHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    position: "relative",
  },
  dateDropdownLabel: {
    flex: 1,
    paddingLeft: 18,
    textAlign: "center",
  },
  compactDropdownLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  compactContextSpan: {
    alignSelf: "stretch",
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.3,
    lineHeight: 16,
    textAlign: "center",
    textTransform: "uppercase",
  },
  // One meta line replaces the old two-column 36pt stat block.
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
    marginTop: 4,
  },
  metaCount: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
  },
  metaValue: {
    color: palette.successText,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
  },
  metaCaption: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 22,
  },
  metaSeparator: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 22,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    paddingHorizontal: 8,
  },
  legendItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  legendSwatch: {
    alignItems: "center",
    height: 12,
    justifyContent: "center",
    width: 20,
  },
  legendSwatchLine: {
    borderRadius: 1,
    height: 2,
    position: "absolute",
    width: "100%",
  },
  legendSwatchDot: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  legendLabel: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 22,
  },
  chartBlock: {
    gap: 10,
    marginTop: 8,
  },
  chartBlockScore: {
    marginTop: 34,
  },
  chartXAxisLabel: {
    color: palette.textMuted,
    fontSize: 9,
    textTransform: "uppercase",
  },
  chartYAxisLabel: {
    color: palette.textMuted,
    fontSize: 12,
  },
  scoreBubbleWrap: {
    alignItems: "center",
    width: SCORE_BUBBLE_WIDTH,
  },
  scoreBubble: {
    alignItems: "center",
    backgroundColor: ACCENT,
    borderRadius: 16,
    elevation: 4,
    minWidth: 48,
    paddingHorizontal: 12,
    paddingVertical: 3,
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  scoreBubbleLabel: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.44,
    lineHeight: 30,
  },
  scoreBubbleTail: {
    backgroundColor: ACCENT,
    height: 10,
    marginTop: -6,
    transform: [{ rotate: "45deg" }],
    width: 10,
  },
  yearBarRow: {
    flexDirection: "row",
    gap: 4,
    marginLeft: Y_AXIS_LABEL_WIDTH,
  },
  yearBar: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: 4,
    justifyContent: "center",
    minHeight: 16,
    paddingVertical: 2,
  },
  yearBarLabel: {
    color: palette.text,
    fontSize: 11,
    lineHeight: 14,
  },
  inlineNote: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  assessmentBarsSection: {
    gap: 14,
    marginTop: 8,
  },
  assessmentHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  assessmentHeaderTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 26,
  },
  assessmentHeaderDate: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 22,
  },
  timelineLink: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 4,
    marginTop: 8,
    paddingVertical: 6,
  },
  timelineLinkDisabled: {
    opacity: 0.4,
  },
  timelineLinkLabel: {
    color: palette.successText,
    fontSize: 15,
    fontWeight: "500",
  },
  modalOverlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    backgroundColor: palette.overlay,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  dropdownMenuCard: {
    backgroundColor: palette.backgroundElevated,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    elevation: 4,
    maxWidth: 320,
    paddingVertical: 6,
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    width: "85%",
  },
  dropdownMenuHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dropdownMenuTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  dropdownCloseButton: {
    padding: 4,
  },
  dropdownMenuItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dropdownMenuItemSelected: {
    backgroundColor: palette.selectionTint,
  },
  dropdownMenuItemLabel: {
    color: palette.text,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "700",
  },
  // Green-400: the 600-shade accent is too dim for text on the dark card.
  dropdownMenuItemLabelSelected: {
    color: palette.successText,
  },
});
