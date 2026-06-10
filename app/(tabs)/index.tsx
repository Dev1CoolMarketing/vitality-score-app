import React from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import dayjs from 'dayjs';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SectionContainer } from '@/components/SectionContainer';
import QuickCheckInRow from '@/components/tracking/QuickCheckInRow';
import VitalityRingSummary from '@/components/vitality/VitalityRingSummary';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { type HormoneLog, hormoneLogsApi } from '@/lib/api/hormoneLogs';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  buildEnergyScoresFromLog,
  getVitalityBand,
  summarizeEnergyScores,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';

function dedupeLogs(logs: (HormoneLog | null | undefined)[]) {
  const seen = new Set<string>();
  const ordered: HormoneLog[] = [];

  logs.forEach((log) => {
    if (!log || seen.has(log.id)) return;
    seen.add(log.id);
    ordered.push(log);
  });

  return ordered;
}

function resolveLatestScoredLog(logs: HormoneLog[]) {
  return (
    logs.find((log) => summarizeEnergyScores(buildEnergyScoresFromLog(log)).score !== null) ?? null
  );
}

function describeLog(log: HormoneLog) {
  const scoreSummary = summarizeEnergyScores(buildEnergyScoresFromLog(log));

  if (scoreSummary.score !== null) {
    return {
      title: 'Vitality score',
      value: `${scoreSummary.score}/100`,
      tone: 'score' as const,
    };
  }

  if (typeof log.doseMg === 'number') {
    const doseLabel = `${log.doseMg} mg`;
    const formFactorLabel = log.formFactor ? ` · ${log.formFactor}` : '';
    return {
      title: 'Dose log',
      value: `${doseLabel}${formFactorLabel}`,
      tone: 'dose' as const,
    };
  }

  return {
    title: log.logType === 'vitality' ? 'Vitality check-in' : 'Tracking log',
    value: 'Saved',
    tone: 'neutral' as const,
  };
}

export default function HomeScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const styles = React.useMemo(() => createStyles(palette), [palette]);
  const { accessToken, status, user } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [latestLog, setLatestLog] = React.useState<HormoneLog | null>(null);
  const [recentLogs, setRecentLogs] = React.useState<HormoneLog[]>([]);

  const loadDashboard = React.useCallback(async () => {
    if (status !== 'authenticated' || !accessToken) {
      setLatestLog(null);
      setRecentLogs([]);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [latest, recent] = await Promise.all([
        hormoneLogsApi.latest(accessToken),
        hormoneLogsApi.listMine(accessToken, { limit: 6 }),
      ]);
      setLatestLog(latest);
      setRecentLogs(recent);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, status]);

  useFocusEffect(
    React.useCallback(() => {
      void loadDashboard();
    }, [loadDashboard]),
  );

  const { refreshing, onRefresh } = usePullToRefresh({ extraRefresh: loadDashboard });

  const timelineLogs = React.useMemo(
    () => dedupeLogs([latestLog, ...recentLogs]),
    [latestLog, recentLogs],
  );
  const activityLogs = React.useMemo(() => timelineLogs.slice(0, 4), [timelineLogs]);
  const latestScoredLog = React.useMemo(() => resolveLatestScoredLog(timelineLogs), [timelineLogs]);
  const latestEnergyScores = React.useMemo(
    () => buildEnergyScoresFromLog(latestScoredLog),
    [latestScoredLog],
  );
  const latestScoreSummary = React.useMemo(
    () => summarizeEnergyScores(latestEnergyScores),
    [latestEnergyScores],
  );
  const latestCategories = React.useMemo(
    () => summarizeVitalityCategoryScores(latestEnergyScores),
    [latestEnergyScores],
  );
  const latestBand =
    latestScoreSummary.score !== null ? getVitalityBand(latestScoreSummary.score) : null;
  const activityCount = timelineLogs.length;
  const accountLabel =
    user?.customerProfile?.name?.trim() ||
    user?.customerProfile?.username ||
    user?.email ||
    'your account';

  const openDoseCheckIn = React.useCallback(() => {
    if (status !== 'authenticated') {
      pushLogin();
      return;
    }
    router.push({ pathname: '/t-log', params: { logType: 'monthly' } });
  }, [pushLogin, router, status]);

  const openVitalityCheckIn = React.useCallback(() => {
    if (status !== 'authenticated') {
      pushLogin();
      return;
    }
    router.push({ pathname: '/t-log', params: { logType: 'vitality' } });
  }, [pushLogin, router, status]);

  const openTracking = React.useCallback(() => {
    if (status !== 'authenticated') {
      pushLogin();
      return;
    }
    router.push('/t-log');
  }, [pushLogin, router, status]);

  if (status === 'loading') {
    return (
      <View style={styles.loadingState}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          colors={[palette.accent]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={palette.accent}
        />
      }
    >
      <SectionContainer fullBleed maxWidth={980}>
        <LinearGradient
          colors={[palette.headerGradientStart, palette.headerGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <Text style={styles.heroEyebrow}>Vitality Score Dashboard</Text>
          <Text style={styles.heroTitle}>
            {status === 'authenticated'
              ? `Welcome back, ${accountLabel}.`
              : 'Track energy, symptoms, and hormone progress.'}
          </Text>
          <Text style={styles.heroBody}>
            {status === 'authenticated'
              ? 'Keep dose logs, vitality check-ins, and score trends in one focused app.'
              : 'This build keeps the Vitality Score tracking experience, stripped down to vitality, logging, settings, and legal screens.'}
          </Text>
          <View style={styles.heroActions}>
            {status === 'authenticated' ? (
              <>
                <Pressable style={styles.heroPrimaryButton} onPress={openVitalityCheckIn}>
                  <Text style={styles.heroPrimaryButtonLabel}>New vitality check-in</Text>
                </Pressable>
                <Pressable style={styles.heroSecondaryButton} onPress={openTracking}>
                  <Text style={styles.heroSecondaryButtonLabel}>Open tracking</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable style={styles.heroPrimaryButton} onPress={pushLogin}>
                  <Text style={styles.heroPrimaryButtonLabel}>Sign in</Text>
                </Pressable>
                <Pressable
                  style={styles.heroSecondaryButton}
                  onPress={() => router.push('/(auth)/register')}
                >
                  <Text style={styles.heroSecondaryButtonLabel}>Create account</Text>
                </Pressable>
              </>
            )}
          </View>
        </LinearGradient>
      </SectionContainer>

      <SectionContainer maxWidth={980}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <Text style={styles.sectionSubtitle}>Jump straight into the two tracking flows.</Text>
        </View>
        <QuickCheckInRow
          onDosePress={openDoseCheckIn}
          onVitalityPress={openVitalityCheckIn}
        />
      </SectionContainer>

      <SectionContainer maxWidth={980}>
        <View style={styles.summaryCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Latest score</Text>
            <Text style={styles.sectionSubtitle}>
              {latestScoredLog
                ? `Captured ${dayjs(latestScoredLog.dateTaken).format('MMM D, YYYY')}`
                : 'Complete a vitality check-in to populate the dashboard.'}
            </Text>
          </View>

          {status !== 'authenticated' ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Sign in to save your score history.</Text>
              <Text style={styles.emptyBody}>
                Your vitality dashboard is tied to your account so you can track trends over time.
              </Text>
            </View>
          ) : loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={palette.accent} />
              <Text style={styles.loadingLabel}>Loading score history…</Text>
            </View>
          ) : latestScoreSummary.score !== null ? (
            <>
              <VitalityRingSummary
                caption={latestBand?.label ?? 'Vitality summary'}
                categories={latestCategories}
                centerFill={palette.backgroundElevated}
                score={latestScoreSummary.score}
                size={206}
              />
              <View style={styles.metricsRow}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricLabel}>Band</Text>
                  <Text style={[styles.metricValue, latestBand ? { color: latestBand.color } : null]}>
                    {latestBand?.rangeLabel ?? '—'}
                  </Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricLabel}>Rated</Text>
                  <Text style={styles.metricValue}>{latestScoreSummary.label}</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricLabel}>Activity logs</Text>
                  <Text style={styles.metricValue}>{activityCount}</Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No completed vitality score yet.</Text>
              <Text style={styles.emptyBody}>
                Your dose logs are still here, but the full 10-point vitality check-in is what unlocks the score rings and category recap.
              </Text>
            </View>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </SectionContainer>

      <SectionContainer maxWidth={980}>
        <View style={styles.activityCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Text style={styles.sectionSubtitle}>The latest saved entries from your tracking history.</Text>
          </View>
          {status !== 'authenticated' ? (
            <Text style={styles.activityEmpty}>Sign in to view recent logs.</Text>
          ) : activityLogs.length === 0 && !loading ? (
            <Text style={styles.activityEmpty}>No logs saved yet.</Text>
          ) : (
            activityLogs.map((log) => {
              const detail = describeLog(log);
              return (
                <View key={log.id} style={styles.activityRow}>
                  <View style={styles.activityCopy}>
                    <Text style={styles.activityTitle}>{detail.title}</Text>
                    <Text style={styles.activityDate}>
                      {dayjs(log.dateTaken).format('MMM D, YYYY · h:mm A')}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.activityValue,
                      detail.tone === 'score'
                        ? styles.activityValueScore
                        : detail.tone === 'dose'
                          ? styles.activityValueDose
                          : null,
                    ]}
                  >
                    {detail.value}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </SectionContainer>
    </ScrollView>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    content: {
      paddingHorizontal: 12,
      paddingTop: 16,
      paddingBottom: 28,
      gap: 16,
    },
    loadingState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.background,
    },
    heroCard: {
      borderRadius: 28,
      paddingHorizontal: 22,
      paddingVertical: 24,
      gap: 12,
    },
    heroEyebrow: {
      color: '#D5E4C0',
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    },
    heroTitle: {
      color: '#FFFFFF',
      fontSize: 28,
      lineHeight: 34,
      fontWeight: '800',
    },
    heroBody: {
      color: '#F2EEE3',
      fontSize: 15,
      lineHeight: 22,
      maxWidth: 680,
    },
    heroActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      paddingTop: 4,
    },
    heroPrimaryButton: {
      minHeight: 46,
      borderRadius: 14,
      backgroundColor: '#FFFFFF',
      paddingHorizontal: 18,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroPrimaryButtonLabel: {
      color: palette.headerGradientStart,
      fontSize: 15,
      fontWeight: '800',
    },
    heroSecondaryButton: {
      minHeight: 46,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      backgroundColor: 'rgba(255,255,255,0.10)',
      paddingHorizontal: 18,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroSecondaryButtonLabel: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    sectionHeader: {
      gap: 4,
      marginBottom: 12,
    },
    sectionTitle: {
      color: palette.text,
      fontSize: 21,
      fontWeight: '800',
    },
    sectionSubtitle: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    summaryCard: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      padding: 20,
      gap: 16,
    },
    activityCard: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      padding: 20,
      gap: 10,
    },
    emptyState: {
      borderRadius: 18,
      backgroundColor: palette.background,
      paddingHorizontal: 16,
      paddingVertical: 18,
      gap: 6,
    },
    emptyTitle: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '700',
    },
    emptyBody: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 21,
    },
    loadingCard: {
      minHeight: 180,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    loadingLabel: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },
    metricsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    metricCard: {
      flex: 1,
      minWidth: 140,
      borderRadius: 18,
      backgroundColor: palette.background,
      paddingHorizontal: 14,
      paddingVertical: 14,
      gap: 4,
    },
    metricLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    metricValue: {
      color: palette.text,
      fontSize: 18,
      fontWeight: '800',
    },
    errorText: {
      color: palette.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    activityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      borderRadius: 18,
      backgroundColor: palette.background,
      paddingHorizontal: 14,
      paddingVertical: 14,
    },
    activityCopy: {
      flex: 1,
      gap: 4,
    },
    activityTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '700',
    },
    activityDate: {
      color: palette.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    activityValue: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '800',
    },
    activityValueScore: {
      color: '#5E9E5E',
    },
    activityValueDose: {
      color: palette.accent,
    },
    activityEmpty: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
  });
