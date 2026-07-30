import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Check, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";
import { VITALITY_WORD } from "@/lib/branding";
import type { AppPalette } from "@/lib/theme/appTheme";
import { WIDE_CONTENT_MAX_WIDTH } from "@/styles/layout";

import BackButton from "@/components/BackButton";
import VitalityAssessmentSummaryContent from "@/components/tracking/VitalityAssessmentSummaryContent";
import { useAuth } from "@/hooks/useAuth";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";
import { hormoneLogsApi } from "@/lib/api/hormoneLogs";
import {
  type SharedTrackingRangeKey
} from "@/lib/trackingOverview";

const rangeTabs: { key: SharedTrackingRangeKey; label: string }[] = [
  { key: "3m", label: "3M" },
  { key: "6m", label: "6M" },
  { key: "year", label: "12M" },
];

const isSharedTrackingRangeKey = (
  value: string | undefined,
): value is SharedTrackingRangeKey =>
  value === "3m" || value === "6m" || value === "year";

const getRouteRange = (
  value: string | string[] | undefined,
): SharedTrackingRangeKey => {
  const firstValue = Array.isArray(value) ? value[0] : value;
  return isSharedTrackingRangeKey(firstValue) ? firstValue : "year";
};

export default function AssessmentSummaryScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { accessToken, status } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const params = useLocalSearchParams<{ range?: string | string[] }>();
  const queryClient = useQueryClient();
  const tabBarHeight = useBottomTabBarHeight();
  const routeRange = useMemo(() => getRouteRange(params.range), [params.range]);
  const [range, setRange] = useState<SharedTrackingRangeKey>(routeRange);
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setRange(routeRange);
  }, [routeRange]);

  const { data: logs = [] } = useQuery({
    queryKey: ["vitality-logs", accessToken],
    enabled: status === "authenticated" && Boolean(accessToken),
    queryFn: () => hormoneLogsApi.listMineAll(accessToken as string),
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({ queryKey: ["vitality-logs"] });
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);

  if (status !== "authenticated") {
    return (
      <View style={styles.signInContainer}>
        <Text style={styles.signInBrand}>{`${VITALITY_WORD.toUpperCase()}™`}</Text>
        <Text style={styles.signInTitle}>Sign in required</Text>
        <Text style={styles.signInSubtitle}>
          Log in to review your assessment summary.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={pushLogin}
          style={styles.signInButton}
        >
          <Text style={styles.signInButtonLabel}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.page}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 24 },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.container}>
          <BackButton
            fallbackPath="/trends"
            label="Back to Trends"
            style={styles.backButton}
            webOnly={false}
          />

          <View style={styles.headerStack}>
            <Text style={styles.title}>Assessment Timeline</Text>
          </View>

          {/* <View style={styles.rangeCard}>
            <Text style={styles.rangeEyebrow}>Timeframe</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Select range (currently ${
                rangeTabs.find((tab) => tab.key === range)?.label ?? range
              })`}
              onPress={() => setRangeMenuOpen(true)}
              style={styles.rangeDropdown}
              testID="assessment-summary-range-dropdown"
            >
              <Text style={styles.rangeDropdownLabel}>
                {rangeTabs.find((tab) => tab.key === range)?.label ?? range}
              </Text>
              <ChevronDown color="#2E5530" size={14} />
            </Pressable>
            <Text style={styles.rangeSpanLabel} testID="assessment-summary-span-label">
              {getSharedRangeSpanLabel(range)}
            </Text>
          </View> */}

          <VitalityAssessmentSummaryContent
            logs={logs}
            range={range}
            testIDPrefix="assessment-summary"
          />
        </View>
      </ScrollView>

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
              <Text style={styles.dropdownMenuTitle}>Select range</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRangeMenuOpen(false)}
                style={styles.dropdownCloseButton}
              >
                <X color={palette.textMuted} size={16} />
              </Pressable>
            </View>
            {rangeTabs.map((tab) => {
              const selected = tab.key === range;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={tab.key}
                  onPress={() => {
                    setRange(tab.key);
                    setRangeMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected ? styles.dropdownMenuItemSelected : null,
                  ]}
                  testID={`assessment-summary-range-${tab.key}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected ? styles.dropdownMenuItemLabelSelected : null,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  {selected ? <Check color={palette.successText} size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    paddingHorizontal: 25,
    paddingTop: 16,
    gap: 18,
  },
  container: {
    width: "100%",
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: "center",
    gap: 16,
  },
  backButton: {
    maxWidth: "100%",
  },
  headerStack: {
    gap: 6,
  },
  title: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "500",
    letterSpacing: -0.48,
    lineHeight: 38,
  },
  rangeCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  rangeEyebrow: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  rangeDropdown: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.accent,
    backgroundColor: palette.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rangeDropdownLabel: {
    color: palette.accent,
    fontSize: 13,
    fontWeight: "700",
  },
  rangeSpanLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15, 23, 42, 0.28)",
  },
  dropdownMenuCard: {
    width: "80%",
    maxWidth: 280,
    borderRadius: 18,
    backgroundColor: palette.backgroundElevated,
    borderWidth: 1,
    borderColor: palette.border,
    paddingVertical: 6,
    shadowColor: palette.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  dropdownMenuHeader: {
    flexDirection: "row",
    alignItems: "center",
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dropdownMenuItemSelected: {
    backgroundColor: palette.selectionTint,
  },
  dropdownMenuItemLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
  },
  dropdownMenuItemLabelSelected: {
    color: palette.successText,
  },
  signInContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.background,
    paddingHorizontal: 24,
  },
  signInBrand: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 2.2,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  signInTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
  },
  signInSubtitle: {
    color: palette.textMuted,
    fontSize: 16,
    marginTop: 8,
    textAlign: "center",
  },
  signInButton: {
    marginTop: 20,
    minWidth: 160,
    borderRadius: 999,
    backgroundColor: palette.accent,
    paddingHorizontal: 24,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  signInButtonLabel: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
