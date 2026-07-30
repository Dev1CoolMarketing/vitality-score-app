import React, { useCallback, useMemo, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import dayjs from 'dayjs';
import { Activity, Calendar, TrendingUp } from 'lucide-react-native';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { SectionContainer } from '@/components/SectionContainer';
import VitalityScoreHero from '@/components/vitality/VitalityScoreHero';
import { vitalityBarGradients } from '@/components/vitality/VitalityOverviewBars';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { hormoneLogsApi } from '@/lib/api/hormoneLogs';
import { HOME_TOP_WASH, setHomeScrollAtTop } from '@/lib/homeHeader';
import type { AppPalette } from '@/lib/theme/appTheme';
import { buildCompletedVitalityAssessments } from '@/lib/trackingOverview';
import {
  buildEnergyScoresFromLog,
  summarizeEnergyScores,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';
import { TRADEMARK_NAME } from '@/lib/branding';

const vitalityQuickActionLogo = require('../../assets/images/vitality-logo.png');

// Green icons on translucent green chips — blends with the cards.
const QUICK_ACTION_ICON_COLOR = '#5E9E5E';
const DASHBOARD_RING_GRADIENTS = {
  sexualVitalityScore: vitalityBarGradients.sexualVitalityScore,
  mentalVitalityScore: vitalityBarGradients.mentalVitalityScore,
  physicalVitalityScore: vitalityBarGradients.physicalVitalityScore,
} as const;
const DASHBOARD_RING_MARKER_COLOR = 'rgba(255,255,255,0.74)';
const DASHBOARD_RING_SIZE = 228;

type QuickActionsRowProps = {
  onLogEventPress: () => void;
  onTrackPress: () => void;
  onTrendsPress: () => void;
  styles: ReturnType<typeof createStyles>;
};

const QuickActionsRow = ({
  onLogEventPress,
  onTrackPress,
  onTrendsPress,
  styles,
}: QuickActionsRowProps) => (
  <SectionContainer style={styles.topCtaSection} wide>
    <View style={styles.quickActionsGrid}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log event"
        onPress={onLogEventPress}
        style={styles.quickActionCard}
      >
        <View style={styles.quickActionIcon}>
          <Calendar color={QUICK_ACTION_ICON_COLOR} size={22} />
        </View>
        <Text style={styles.quickActionLabel} numberOfLines={2}>
          Log Event
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open tracking"
        onPress={onTrackPress}
        style={styles.quickActionCard}
      >
        <View style={styles.quickActionIcon}>
          <Activity color={QUICK_ACTION_ICON_COLOR} size={22} />
        </View>
        <Text style={styles.quickActionLabel} numberOfLines={2}>
          Track
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open trends"
        onPress={onTrendsPress}
        style={styles.quickActionCard}
      >
        <View style={styles.quickActionIcon}>
          <TrendingUp color={QUICK_ACTION_ICON_COLOR} size={22} />
        </View>
        <Text style={styles.quickActionLabel} numberOfLines={1}>
          Trends
        </Text>
      </Pressable>
    </View>
  </SectionContainer>
);

type LogEventChooserProps = {
  visible: boolean;
  isDesktop: boolean;
  onClose: () => void;
  onLogDose: () => void;
  onLogVitality: () => void;
  styles: ReturnType<typeof createStyles>;
};

// Centered modal on desktop, slide-up sheet on mobile.
const LogEventChooser = ({
  visible,
  isDesktop,
  onClose,
  onLogDose,
  onLogVitality,
  styles,
}: LogEventChooserProps) => (
  <Modal
    transparent
    visible={visible}
    animationType={isDesktop ? 'fade' : 'slide'}
    onRequestClose={onClose}
  >
    <View
      style={[
        styles.logEventOverlay,
        isDesktop ? styles.logEventOverlayCentered : styles.logEventOverlayBottom,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close log event menu"
        onPress={onClose}
        style={StyleSheet.absoluteFillObject}
      />
      <View
        style={[
          styles.logEventCard,
          isDesktop ? styles.logEventCardModal : styles.logEventCardSheet,
        ]}
      >
        <Text style={styles.logEventTitle}>Log Event</Text>
        <Text style={styles.logEventSubtitle}>What would you like to log?</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onLogDose}
          style={styles.logEventOption}
          testID="log-event-dose"
        >
          <View style={styles.logEventOptionIcon}>
            <Calendar color={QUICK_ACTION_ICON_COLOR} size={20} />
          </View>
          <View style={styles.logEventOptionCopy}>
            <Text style={styles.logEventOptionLabel}>Log Dose</Text>
            <Text style={styles.logEventOptionHint}>
              Record a testosterone dose
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onLogVitality}
          style={styles.logEventOption}
          testID="log-event-vitality"
        >
          <View style={styles.logEventOptionIcon}>
            <Image
              source={vitalityQuickActionLogo}
              style={styles.logEventOptionLogo}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
          <View style={styles.logEventOptionCopy}>
            <Text style={styles.logEventOptionLabel}>{`Log ${TRADEMARK_NAME}™`}</Text>
            <Text style={styles.logEventOptionHint}>
              10 quick symptom ratings
            </Text>
          </View>
        </Pressable>
      </View>
    </View>
  </Modal>
);

const HomeScreen = () => {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { accessToken, status: authStatus } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const { refreshing, onRefresh } = usePullToRefresh();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktopLayout = windowWidth >= 768;
  const [logEventOpen, setLogEventOpen] = useState(false);

  const { data: homeVitalityLogs = [], isLoading: loadingHomeVitalityLogs } = useQuery({
    queryKey: ['vitality-logs', accessToken],
    enabled: authStatus === 'authenticated' && Boolean(accessToken),
    // listMineAll, not a capped listMine: Trends and the assessment summary
    // register the same query key with listMineAll, so a 365-row cap here just
    // made the hero's row set depend on which screen filled the cache first.
    // It also cut off the last completed assessment for anyone logging daily.
    queryFn: () => hormoneLogsApi.listMineAll(accessToken as string),
  });

  // Newest *completed* assessment, not newest vitality row. The daily check-in
  // (hydration, sleep, stress) also saves `logType: 'vitality'` with no ratings,
  // so picking the newest row dropped the hero back to its empty state the
  // moment a user logged a glass of water. Same helper the Trends tab uses.
  const latestVitalityLog = useMemo(
    () => buildCompletedVitalityAssessments(homeVitalityLogs)[0]?.log ?? null,
    [homeVitalityLogs],
  );
  const latestVitalityEnergyScores = useMemo(
    () => (latestVitalityLog ? buildEnergyScoresFromLog(latestVitalityLog) : null),
    [latestVitalityLog],
  );
  const latestVitalitySummary = useMemo(
    () =>
      latestVitalityEnergyScores
        ? summarizeEnergyScores(latestVitalityEnergyScores)
        : null,
    [latestVitalityEnergyScores],
  );
  const latestVitalityCategories = useMemo(
    () =>
      latestVitalityEnergyScores
        ? summarizeVitalityCategoryScores(latestVitalityEnergyScores)
        : [],
    [latestVitalityEnergyScores],
  );
  const latestVitalitySavedAtLabel = useMemo(() => {
    if (!latestVitalityLog) return null;
    const savedAt = dayjs(latestVitalityLog.dateTaken);
    return savedAt.isValid()
      ? savedAt.format('MMM D, YYYY [at] h:mm A')
      : 'Your latest check-in';
  }, [latestVitalityLog]);
  const handleStartVitalityPress = useCallback(() => {
    if (authStatus === 'authenticated') {
      router.push({
        pathname: '/t-log',
        params: { logType: 'vitality', start: 'assessment' },
      });
      return;
    }
    pushLogin();
  }, [authStatus, pushLogin, router]);
  const handleTrackPress = useCallback(() => {
    if (authStatus !== 'authenticated') {
      pushLogin();
      return;
    }
    router.push('/t-log');
  }, [authStatus, pushLogin, router]);
  const handleTrendsPress = useCallback(() => {
    if (authStatus !== 'authenticated') {
      pushLogin();
      return;
    }
    router.push('/trends');
  }, [authStatus, pushLogin, router]);
  // Lets the nav header blend into the hero gradient while the feed is at rest.
  const handleHomeScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setHomeScrollAtTop(event.nativeEvent.contentOffset.y <= 8);
    },
    [],
  );

  return (
    <ScrollView
      style={styles.safeArea}
      contentContainerStyle={styles.container}
      onScroll={handleHomeScroll}
      scrollEventThrottle={16}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <LinearGradient
        colors={[HOME_TOP_WASH, palette.homeGradientMid, palette.background]}
        locations={[0, 0.55, 1]}
        pointerEvents="none"
        style={styles.topGradient}
      />
      <SectionContainer style={styles.vitalitySection} wide>
        <VitalityScoreHero
          authenticated={authStatus === 'authenticated'}
          band={latestVitalitySummary?.band ?? null}
          categories={latestVitalityCategories}
          compactCategoryGradients={DASHBOARD_RING_GRADIENTS}
          compactOverallRingTipColor={DASHBOARD_RING_MARKER_COLOR}
          compactRingSize={DASHBOARD_RING_SIZE}
          energyScores={latestVitalityEnergyScores}
          flat
          loading={authStatus === 'authenticated' && loadingHomeVitalityLogs}
          onStartTracking={handleStartVitalityPress}
          savedAtLabel={latestVitalitySavedAtLabel}
          score={latestVitalitySummary?.score ?? null}
          showEmptyDescription={false}
          showHeaderRow={false}
        />
      </SectionContainer>

      <QuickActionsRow
        onLogEventPress={() => setLogEventOpen(true)}
        onTrackPress={handleTrackPress}
        onTrendsPress={handleTrendsPress}
        styles={styles}
      />

      <LogEventChooser
        visible={logEventOpen}
        isDesktop={isDesktopLayout}
        onClose={() => setLogEventOpen(false)}
        onLogDose={() => {
          setLogEventOpen(false);
          if (authStatus !== 'authenticated') {
            pushLogin();
            return;
          }
          router.push({ pathname: '/t-log', params: { logType: 'monthly' } });
        }}
        onLogVitality={() => {
          setLogEventOpen(false);
          handleStartVitalityPress();
        }}
        styles={styles}
      />
    </ScrollView>
  );
};

export default HomeScreen;

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: palette.background,
    },
    container: {
      paddingBottom: 64,
      alignItems: 'center',
      gap: 16,
    },
    topGradient: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 420,
    },
    vitalitySection: {
      marginTop: 12,
    },
    topCtaSection: {
      marginTop: 4,
    },
    quickActionsGrid: {
      width: '100%',
      flexDirection: 'row',
      gap: 12,
    },
    quickActionCard: {
      flex: 1,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      paddingHorizontal: 12,
      paddingVertical: 14,
      alignItems: 'center',
      gap: 10,
      minHeight: 96,
    },
    quickActionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(94, 158, 94, 0.14)',
    },
    quickActionLabel: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    logEventOverlay: {
      flex: 1,
      backgroundColor: palette.overlay,
    },
    logEventOverlayCentered: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    logEventOverlayBottom: {
      justifyContent: 'flex-end',
    },
    logEventCard: {
      backgroundColor: palette.backgroundElevated,
      padding: 20,
      gap: 12,
    },
    logEventCardModal: {
      width: '100%',
      maxWidth: 420,
      borderRadius: 24,
    },
    logEventCardSheet: {
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingBottom: 28,
    },
    logEventTitle: {
      color: palette.text,
      fontSize: 20,
      fontWeight: '800',
    },
    logEventSubtitle: {
      color: palette.textMuted,
      fontSize: 14,
      marginTop: -6,
    },
    logEventOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.background,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    logEventOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(94, 158, 94, 0.14)',
    },
    logEventOptionLogo: {
      width: 30,
      height: 30,
    },
    logEventOptionCopy: {
      flex: 1,
      gap: 2,
    },
    logEventOptionLabel: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '700',
    },
    logEventOptionHint: {
      color: palette.textMuted,
      fontSize: 13,
    },
  });
