import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { VitalityCategoryScoreSummary } from '@/lib/vitality';

type VitalityRingSummaryProps = {
  caption?: string | null;
  categories: VitalityCategoryScoreSummary[];
  centerFill?: string;
  score: number | null;
  size?: number;
  testID?: string;
};

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

export default function VitalityRingSummary({
  caption,
  categories,
  centerFill = '#FFFFFF',
  score,
  size = 212,
  testID,
}: VitalityRingSummaryProps) {
  const ringCount = Math.max(1, Math.min(categories.length, 3));
  const strokeWidth = size >= 220 ? 16 : 14;
  const gap = size >= 220 ? 12 : 10;
  const radiusStep = strokeWidth + gap;
  const outerRadius = size / 2 - strokeWidth / 2 - 6;
  const innerRadius = outerRadius - (ringCount - 1) * radiusStep;
  const centerSize = Math.max(44, (innerRadius - strokeWidth / 2 - 7) * 2);
  const scoreFontSize = Math.max(24, Math.min(centerSize * 0.44, 36));
  const valueLabel = score === null ? '—' : String(score);

  return (
    <View style={styles.shell} testID={testID}>
      <View style={[styles.dial, { width: size, height: size }]}>
        <Svg height={size} width={size}>
          {categories.slice(0, 3).map((category, index) => {
            const radius = outerRadius - index * radiusStep;
            const circumference = 2 * Math.PI * radius;
            const ratio = clampRatio(category.value, category.max);
            const dashOffset = circumference - circumference * ratio;

            return (
              <Fragment key={category.key}>
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  fill="none"
                  r={radius}
                  stroke={category.tint}
                  strokeWidth={strokeWidth}
                />
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  fill="none"
                  r={radius}
                  rotation="-90"
                  origin={`${size / 2}, ${size / 2}`}
                  stroke={category.color}
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  strokeWidth={strokeWidth}
                />
              </Fragment>
            );
          })}
        </Svg>
        <View
          style={[
            styles.centerCore,
            {
              width: centerSize,
              height: centerSize,
              borderRadius: centerSize / 2,
              backgroundColor: centerFill,
            },
          ]}
        >
          <Text
            style={[
              styles.centerValue,
              { fontSize: scoreFontSize, lineHeight: scoreFontSize * 0.92 },
            ]}
          >
            {valueLabel}
          </Text>
        </View>
      </View>

      {caption ? <Text style={styles.caption}>{caption}</Text> : null}

      <View style={styles.legend}>
        {categories.slice(0, 3).map((category) => (
          <View
            key={category.key}
            style={[styles.legendChip, { backgroundColor: category.tint }]}
          >
            <View style={[styles.legendDot, { backgroundColor: category.color }]} />
            <Text style={styles.legendLabel}>{category.shortLabel}</Text>
            <Text style={[styles.legendValue, { color: category.color }]}>
              {category.value ?? '—'}
              <Text style={styles.legendScale}>/{category.max}</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignItems: 'center',
    gap: 14,
  },
  dial: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCore: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F140E',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  centerValue: {
    color: '#0F140E',
    fontWeight: '900',
  },
  legend: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  legendChip: {
    flex: 1,
    minWidth: 0,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 12,
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    marginTop: 2,
  },
  legendLabel: {
    color: '#0F140E',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  legendValue: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  legendScale: {
    color: '#5F695C',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  caption: {
    color: '#0F140E',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
});
