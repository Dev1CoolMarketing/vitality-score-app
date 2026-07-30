import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import VitalityScoreOverTime from "@/components/vitality/VitalityScoreOverTime";
import { useAppTheme } from "@/hooks/useAppTheme";
import { WIDE_CONTENT_MAX_WIDTH } from "@/styles/layout";
import { VITALITY_WORD } from "@/lib/branding";
import { useAuth } from "@/hooks/useAuth";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";
import { hormoneLogsApi } from "@/lib/api/hormoneLogs";
import type { VitalityTrackingPreferences } from "@/lib/api/customers";
import { resolveLifestyleGoals } from "@/lib/careTracking";
import type { AppPalette } from "@/lib/theme/appTheme";
import type { SharedTrackingRangeKey } from "@/lib/trackingOverview";

export default function TrendsScreen() {
  const router = useRouter();
  const { accessToken, status, user } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const queryClient = useQueryClient();
  const tabBarHeight = useBottomTabBarHeight();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [refreshing, setRefreshing] = useState(false);

  const { data: logs = [] } = useQuery({
    queryKey: ["vitality-logs", accessToken],
    enabled: status === "authenticated" && Boolean(accessToken),
    queryFn: () => hormoneLogsApi.listMineAll(accessToken as string),
  });

  const lifestyleGoals = useMemo(
    () =>
      resolveLifestyleGoals(
        user?.customerProfile
          ?.vitalityPreferences as VitalityTrackingPreferences | undefined,
      ),
    [user?.customerProfile?.vitalityPreferences],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({ queryKey: ["vitality-logs"] });
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);

  const openAssessmentTimeline = useCallback(
    (range: SharedTrackingRangeKey) => {
      router.push({
        pathname: "/assessment-summary",
        params: { range },
      });
    },
    [router],
  );

  if (status !== "authenticated") {
    return (
      <View style={styles.signInContainer}>
        <Text style={styles.signInBrand}>{`${VITALITY_WORD.toUpperCase()}™`}</Text>
        <Text style={styles.signInTitle}>Sign in required</Text>
        <Text style={styles.signInSubtitle}>
          Log in to see trends from your saved check-ins and daily habits.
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
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + 24 }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.container}>
        <VitalityScoreOverTime
          goals={lifestyleGoals}
          logs={logs}
          onOpenAssessmentTimeline={openAssessmentTimeline}
        />
      </View>
    </ScrollView>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    signInContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.background,
      paddingHorizontal: 24,
    },
    signInBrand: {
      fontSize: 14,
      fontWeight: "800",
      letterSpacing: 2.2,
      textTransform: "uppercase",
      color: palette.textMuted,
      marginBottom: 8,
    },
    signInTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: palette.text,
    },
    signInSubtitle: {
      fontSize: 16,
      color: palette.textMuted,
      textAlign: "center",
      marginTop: 8,
    },
    signInButton: {
      marginTop: 20,
      minWidth: 160,
      borderRadius: 999,
      backgroundColor: palette.accentStrong,
      paddingHorizontal: 24,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    signInButtonLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: "#FFFFFF",
    },
    page: {
      flex: 1,
      backgroundColor: palette.background,
    },
    content: {
      paddingHorizontal: 16,
      paddingTop: 24,
      gap: 18,
    },
    container: {
      width: "100%",
      maxWidth: WIDE_CONTENT_MAX_WIDTH,
      alignSelf: "center",
      gap: 12,
      position: "relative",
    },
  });
