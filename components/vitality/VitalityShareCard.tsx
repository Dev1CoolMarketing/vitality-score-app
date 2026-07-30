import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { appStaticPalette } from '@/lib/theme/appTheme';
import { TRADEMARK_NAME } from '@/lib/branding';

import VitalityOverviewBars, {
  vitalityBarGradients,
  vitalityBarIcons,
  vitalityBarIconTints,
  vitalityBarTrackGradients,
} from '@/components/vitality/VitalityOverviewBars';
import {
  energyLabelMap,
  type EnergyScores,
  type VitalityBand,
  type VitalityCategoryScoreSummary,
  vitalityTrendCategoryConfig,
} from '@/lib/vitality';

const APP_PALETTE = appStaticPalette;

export type VitalityShareCardProps = {
  band: VitalityBand | null;
  categories: VitalityCategoryScoreSummary[];
  energyScores: EnergyScores;
  score: number | null;
};

const METRIC_MAX = 10;

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

const flattenLabel = (value: string) => value.replace(/\n/g, ' ');

const VitalityShareCard = forwardRef<View, VitalityShareCardProps>(
  ({ band: _band, categories, energyScores, score }, ref) => {
    const sections = categories.map((category) => ({
      category,
      metrics: vitalityTrendCategoryConfig[category.key].metricOrder.map(
        (metricKey) => ({
          key: metricKey,
          label: flattenLabel(energyLabelMap[metricKey]),
          value: energyScores[metricKey],
        }),
      ),
    }));

    return (
      <View ref={ref} collapsable={false} style={styles.card}>
        <VitalityOverviewBars
          categories={[]}
          score={score}
          scoreLabel={TRADEMARK_NAME}
          testIDPrefix="vitality-share-overview"
          trackTone="dark"
        />

        {sections.map(({ category, metrics }) => {
          const categoryRatio = clampRatio(category.value, category.max);
          const CategoryIcon = vitalityBarIcons[category.key];

          return (
            <View key={category.key} style={styles.section}>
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
                style={styles.sectionHeaderBar}
              >
                <LinearGradient
                  colors={vitalityBarTrackGradients[category.key]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.sectionHeaderTrackBase}
                />
                <LinearGradient
                  colors={[
                    vitalityBarGradients[category.key][1],
                    vitalityBarGradients[category.key][0],
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.sectionHeaderFill,
                    { width: `${categoryRatio * 100}%` },
                  ]}
                />
                <View style={styles.sectionHeaderContent}>
                  <View style={styles.sectionHeaderLead}>
                    <View
                      style={[
                        styles.sectionHeaderIconBadge,
                        {
                          backgroundColor: vitalityBarIconTints[category.key],
                          borderColor: vitalityBarGradients[category.key][0],
                        },
                      ]}
                    >
                      <CategoryIcon
                        color={vitalityBarGradients[category.key][1]}
                        size={18}
                        strokeWidth={2.1}
                      />
                    </View>
                    <Text numberOfLines={1} style={styles.sectionHeaderTitle}>
                      {category.label}
                    </Text>
                  </View>
                  <View style={styles.sectionHeaderPill}>
                    <Text style={styles.sectionHeaderPillText}>
                      {category.value ?? '—'}/{category.max}
                    </Text>
                  </View>
                </View>
              </View>

              {metrics.map((metric, index) => {
                const metricRatio = clampRatio(metric.value, METRIC_MAX);
                const showDivider = index < metrics.length - 1;

                return (
                  <View key={metric.key} style={styles.metricGroup}>
                    <View style={styles.metricRow}>
                      <Text numberOfLines={2} style={styles.metricLabel}>
                        {metric.label}
                      </Text>
                      <View style={styles.metricBarWrap}>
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
                          style={styles.metricTrack}
                        >
                          <LinearGradient
                            colors={vitalityBarTrackGradients[category.key]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.metricTrackBase}
                          />
                          <LinearGradient
                            colors={[
                              vitalityBarGradients[category.key][1],
                              vitalityBarGradients[category.key][0],
                            ]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[
                              styles.metricFill,
                              { width: `${metricRatio * 100}%` },
                            ]}
                          />
                        </View>
                        <Text style={styles.metricValue}>
                          {metric.value ?? '—'}/{METRIC_MAX}
                        </Text>
                      </View>
                    </View>
                    {showDivider ? <View style={styles.metricDivider} /> : null}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    );
  },
);

VitalityShareCard.displayName = 'VitalityShareCard';

export default VitalityShareCard;

const styles = StyleSheet.create({
  card: {
    width: 390,
    backgroundColor: APP_PALETTE.backgroundElevated,
    paddingHorizontal: 22,
    paddingVertical: 24,
    gap: 18,
  },
  section: {
    gap: 12,
  },
  sectionHeaderBar: {
    width: '100%',
    minHeight: 58,
    borderRadius: 20,
    overflow: 'hidden',
  },
  sectionHeaderTrackBase: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  sectionHeaderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 20,
  },
  sectionHeaderContent: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionHeaderLead: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  sectionHeaderIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sectionHeaderTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  sectionHeaderPill: {
    borderRadius: 999,
    backgroundColor: '#050505',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sectionHeaderPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  metricGroup: {
    gap: 10,
  },
  metricRow: {
    gap: 8,
  },
  metricLabel: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '700',
  },
  metricBarWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metricTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#223322',
  },
  metricTrackBase: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
  },
  metricFill: {
    height: '100%',
    borderRadius: 999,
  },
  metricValue: {
    width: 50,
    textAlign: 'right',
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
  metricDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#D1D5DB',
    opacity: 0.9,
  },
});
