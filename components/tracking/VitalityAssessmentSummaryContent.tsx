import { ShieldCheck, Target, TrendingUp, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";
import type { AppPalette } from "@/lib/theme/appTheme";

import type { HormoneLog } from "@/lib/api/hormoneLogs";
import {
  buildVitalityAssessmentTimelineData,
  buildVitalityAssessmentTimelineEntries,
  type SharedTrackingRangeKey,
  type VitalityAssessmentTimelineEntry,
  type VitalityTrendInsightTone,
} from "@/lib/trackingOverview";
import { getVitalityBand } from "@/lib/vitality";

type VitalityAssessmentSummaryContentProps = {
  logs: HormoneLog[];
  range: SharedTrackingRangeKey;
  testIDPrefix?: string;
};

type TimelineFilterKey = SharedTrackingRangeKey | "all";

const timelineFilterTabs: { key: TimelineFilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "3m", label: "3M" },
  { key: "6m", label: "6M" },
  { key: "year", label: "12M" },
];

// Fill/border green; text tones come from the palette per theme.
const ACCENT = "#16A34A";
const TIMELINE_ENTRY_LIMIT = 4;

const getInsightToneColor = (
  tone: VitalityTrendInsightTone,
  palette: AppPalette,
) => {
  if (tone === "positive") return palette.successText;
  if (tone === "caution") return "#D97706";
  return palette.text;
};

const getInsightBubbleColor = (
  tone: VitalityTrendInsightTone,
  palette: AppPalette,
) => {
  if (tone === "caution") return "rgba(249,115,22,0.15)";
  return palette.border;
};

const TimelineEntryRow = ({
  entry,
  isLastEntry,
}: {
  entry: VitalityAssessmentTimelineEntry;
  isLastEntry: boolean;
}) => {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const bandColor = getVitalityBand(entry.score).color;

  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineRail}>
        <View style={[styles.timelineDot, { backgroundColor: bandColor }]} />
        {!isLastEntry ? (
          <View
            style={[styles.timelineConnector, { backgroundColor: bandColor }]}
          />
        ) : null}
      </View>
      <View
        style={[
          styles.timelineCopy,
          !isLastEntry ? styles.timelineCopySpaced : null,
        ]}
      >
        <Text style={styles.timelineTitle}>
          Score {entry.score} · {entry.bandLabel}
        </Text>
        <Text style={styles.timelineMeta}>
          {entry.dateLabel} · {entry.relativeDateLabel}
        </Text>
      </View>
    </View>
  );
};

export default function VitalityAssessmentSummaryContent({
  logs,
  range,
  testIDPrefix = "assessment-summary",
}: VitalityAssessmentSummaryContentProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilterKey>("all");

  const summaryData = useMemo(
    () => buildVitalityAssessmentTimelineData(logs, range),
    [logs, range],
  );
  const timelineEntries = summaryData.entries.slice(0, TIMELINE_ENTRY_LIMIT);
  const modalEntries = useMemo(
    () => buildVitalityAssessmentTimelineEntries(logs, timelineFilter),
    [logs, timelineFilter],
  );

  const summaryRows = [
    {
      key: "trajectory",
      testID: `${testIDPrefix}-trajectory`,
      labelTestID: `${testIDPrefix}-trajectory-label`,
      detailTestID: undefined,
      title: "Trend",
      Icon: TrendingUp,
      insight: summaryData.trajectory,
    },
    {
      key: "priority",
      testID: `${testIDPrefix}-priority`,
      labelTestID: `${testIDPrefix}-priority-label`,
      detailTestID: undefined,
      title: "Priority Area",
      Icon: Target,
      insight: summaryData.priorityArea,
    },
    {
      key: "signal",
      testID: `${testIDPrefix}-signal`,
      labelTestID: `${testIDPrefix}-signal-label`,
      detailTestID: `${testIDPrefix}-signal-detail`,
      title: "Confidence",
      Icon: ShieldCheck,
      insight: summaryData.signalStrength,
    },
  ];

  return (
    <View style={styles.stack}>
      <View>
        <View style={styles.timelineHeaderRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTimelineModalOpen(true)}
            style={styles.viewAllButton}
            testID={`${testIDPrefix}-view-all`}
          >
            <Text style={styles.viewAllLabel}>View all</Text>
          </Pressable>
        </View>
        {timelineEntries.length > 0 ? (
          <View style={styles.timeline} testID={`${testIDPrefix}-timeline`}>
            {timelineEntries.map((entry, index) => (
              <TimelineEntryRow
                entry={entry}
                isLastEntry={index === timelineEntries.length - 1}
                key={entry.id}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.emptyNote}>
            No completed assessments yet for this range.
          </Text>
        )}
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryCardHeader}>
          <Text style={styles.summaryCardTitle}>Provider View Summary</Text>
        </View>
        {summaryRows.map((row) => (
          <View key={row.key} style={styles.summaryRowGroup}>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow} testID={row.testID}>
              <View
                style={[
                  styles.summaryIconBubble,
                  { backgroundColor: getInsightBubbleColor(row.insight.tone, palette) },
                ]}
              >
                <row.Icon
                  color={getInsightToneColor(row.insight.tone, palette)}
                  size={22}
                />
              </View>
              <View style={styles.summaryLabelColumn}>
                <Text style={styles.summaryRowTitle}>{row.title}</Text>
                <Text
                  style={[
                    styles.summaryRowValue,
                    { color: getInsightToneColor(row.insight.tone, palette) },
                  ]}
                  testID={row.labelTestID}
                >
                  {row.insight.label}
                </Text>
              </View>
              <Text style={styles.summaryRowDetail} testID={row.detailTestID}>
                {row.insight.detail}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setTimelineModalOpen(false)}
        transparent
        visible={timelineModalOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            onPress={() => setTimelineModalOpen(false)}
            style={styles.modalBackdrop}
          />
          <View
            style={styles.timelineModalCard}
            testID={`${testIDPrefix}-timeline-modal`}
          >
            <View style={styles.timelineModalHeader}>
              <Text style={styles.timelineModalTitle}>All Assessments</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTimelineModalOpen(false)}
                style={styles.timelineModalClose}
              >
                <X color={palette.textMuted} size={16} />
              </Pressable>
            </View>
            <View style={styles.timelineFilterRow}>
              {timelineFilterTabs.map((tab) => {
                const selected = tab.key === timelineFilter;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={tab.key}
                    onPress={() => setTimelineFilter(tab.key)}
                    style={[
                      styles.timelineFilterChip,
                      selected ? styles.timelineFilterChipSelected : null,
                    ]}
                    testID={`${testIDPrefix}-timeline-filter-${tab.key}`}
                  >
                    <Text
                      style={[
                        styles.timelineFilterChipLabel,
                        selected
                          ? styles.timelineFilterChipLabelSelected
                          : null,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <ScrollView
              contentContainerStyle={styles.timelineModalListContent}
              style={styles.timelineModalList}
            >
              {modalEntries.length > 0 ? (
                modalEntries.map((entry, index) => (
                  <TimelineEntryRow
                    entry={entry}
                    isLastEntry={index === modalEntries.length - 1}
                    key={entry.id}
                  />
                ))
              ) : (
                <Text style={styles.emptyNote}>
                  No completed assessments for this filter.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  stack: {
    gap: 28,
  },
  timelineHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 6,
  },
  viewAllButton: {
    paddingVertical: 4,
  },
  viewAllLabel: {
    color: palette.successText,
    fontSize: 14,
    fontWeight: "600",
  },
  timeline: {
    paddingTop: 4,
  },
  timelineRow: {
    flexDirection: "row",
    gap: 20,
  },
  timelineRail: {
    alignItems: "center",
    width: 14,
  },
  timelineDot: {
    borderRadius: 7,
    height: 14,
    marginTop: 5,
    width: 14,
  },
  timelineConnector: {
    flex: 1,
    width: 2,
  },
  timelineCopy: {
    flex: 1,
  },
  timelineCopySpaced: {
    paddingBottom: 20,
  },
  timelineTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 27,
  },
  timelineMeta: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: 0.28,
    lineHeight: 22,
    textTransform: "uppercase",
  },
  emptyNote: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  summaryCard: {
    backgroundColor: palette.surfaceInset,
    borderColor: palette.border,
    borderRadius: 32,
    borderWidth: 1,
    overflow: "hidden",
  },
  summaryCardHeader: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  summaryCardTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: "600",
    lineHeight: 30,
  },
  summaryRowGroup: {
    width: "100%",
  },
  summaryDivider: {
    backgroundColor: palette.border,
    height: 1,
    width: "100%",
  },
  summaryRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  summaryIconBubble: {
    alignItems: "center",
    borderRadius: 100,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  summaryLabelColumn: {
    gap: 2,
    width: 110,
  },
  summaryRowTitle: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 22,
  },
  summaryRowValue: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 22,
  },
  summaryRowDetail: {
    color: palette.text,
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
  },
  modalOverlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    backgroundColor: "rgba(15, 23, 42, 0.28)",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  timelineModalCard: {
    backgroundColor: palette.backgroundElevated,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    elevation: 4,
    maxHeight: "72%",
    maxWidth: 360,
    paddingBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 10,
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    width: "92%",
  },
  timelineModalHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  timelineModalTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "700",
  },
  timelineModalClose: {
    padding: 4,
  },
  timelineFilterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
    marginTop: 4,
  },
  timelineFilterChip: {
    borderColor: palette.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  timelineFilterChipSelected: {
    backgroundColor: palette.selectionTint,
    borderColor: ACCENT,
  },
  timelineFilterChipLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  timelineFilterChipLabelSelected: {
    color: palette.successText,
  },
  timelineModalList: {
    flexGrow: 0,
  },
  timelineModalListContent: {
    paddingBottom: 4,
    paddingTop: 4,
  },
});
