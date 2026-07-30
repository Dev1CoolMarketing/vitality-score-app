import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import type {
  VitalityCategoryScoreSummary,
  VitalityTrendCategoryKey,
} from '@/lib/vitality';

type VitalityRingSummaryProps = {
  animated?: boolean;
  animationDelayMs?: number;
  animationDurationMs?: number;
  /** Rings render solid — only the first stop of each pair is used. */
  categoryGradients?: Partial<
    Record<VitalityTrendCategoryKey, readonly [string, string]>
  >;
  /** Optional per-category overrides for the unfilled track color. */
  categoryTrackColors?: Partial<Record<VitalityTrendCategoryKey, string>>;
  caption?: string | null;
  categories: VitalityCategoryScoreSummary[];
  centerFill?: string;
  /** Overrides score text inside the dial, useful when a transparent center
      sits on a light surface. */
  centerTextColor?: string;
  centerMutedTextColor?: string;
  dialFooter?: ReactNode;
  dialHeader?: ReactNode;
  /** Rendered inside the dial center, directly under the score. */
  centerFooter?: ReactNode;
  overallRing?: {
    /** Separator lines between the `boxes` variant's segments. */
    boxBorderColor?: string;
    /** For the `bars`/`dots` variants the active ticks sweep from [0] at the
        start of the fill to [1] at the progress tip; legacy ticks render solid
        [0]. `boxes` renders a solid [1] fill. */
    gradient: readonly [string, string];
    max: number;
    renderMode?: 'arc' | 'ticks';
    tickCount?: number;
    /** Draws extended white ticks at every 10-point position (0, 10 … 90) so
        the dial reads as a 0–100 scale. Requires tickCount divisible by 10. */
    showScaleMarks?: boolean;
    /** `bars` = chunky bezel segments (Figma dial V1), `dots` = fine round
        ticks (V2), `boxes` = a thicker gapless ring split by border lines with
        a white border at every 10-point boundary (V4). Unset keeps the legacy
        major/minor tick look. */
    tickVariant?: 'bars' | 'dots' | 'boxes';
    /** Marks the tick at the progress edge (the dial's white needle). */
    tipColor?: string;
    trackColor: string;
    value: number | null;
  };
  score: number | null;
  showCenterLoaderWhileAnimating?: boolean;
  showLegend?: boolean;
  size?: number;
  testID?: string;
};

const clampRatio = (value: number | null, max: number) => {
  if (value === null || max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
};

const polarToCartesian = (
  center: number,
  radius: number,
  angleDegrees: number,
) => {
  const angleRadians = (Math.PI / 180) * angleDegrees;
  return {
    x: center + radius * Math.cos(angleRadians),
    y: center + radius * Math.sin(angleRadians),
  };
};

const interpolateHexColor = (
  startColor: string,
  endColor: string,
  progress: number,
) => {
  const safeProgress = Math.max(0, Math.min(1, progress));
  const start = startColor.replace('#', '');
  const end = endColor.replace('#', '');
  const mixChannel = (offset: number) => {
    const from = parseInt(start.slice(offset, offset + 2), 16);
    const to = parseInt(end.slice(offset, offset + 2), 16);
    return Math.round(from + (to - from) * safeProgress)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${mixChannel(0)}${mixChannel(2)}${mixChannel(4)}`;
};

export default function VitalityRingSummary({
  animated = false,
  animationDelayMs = 0,
  animationDurationMs = 1400,
  categoryGradients,
  categoryTrackColors,
  caption,
  categories,
  centerFill = '#FFFFFF',
  centerTextColor,
  centerMutedTextColor,
  centerFooter,
  dialFooter,
  dialHeader,
  overallRing,
  score,
  showCenterLoaderWhileAnimating = false,
  showLegend = true,
  size = 212,
  testID,
}: VitalityRingSummaryProps) {
  // Includes the tick variant so switching ring styles replays the fill.
  const animationSignature = useMemo(
    () =>
      [
        score ?? 'score-null',
        overallRing?.value ?? 'overall-null',
        overallRing?.tickVariant ?? 'no-variant',
        ...categories
          .slice(0, 3)
          .map((category) => `${category.key}:${category.value ?? 'null'}`),
      ].join('|'),
    [categories, overallRing?.tickVariant, overallRing?.value, score],
  );
  const [animationProgress, setAnimationProgress] = useState(animated ? 0 : 1);

  useEffect(() => {
    if (!animated) {
      setAnimationProgress(1);
      return;
    }

    let frameId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    setAnimationProgress(0);

    const beginAnimation = () => {
      const startedAt = Date.now();

      const step = () => {
        const elapsed = Date.now() - startedAt;
        const linearProgress = Math.min(elapsed / animationDurationMs, 1);
        const easedProgress = 1 - Math.pow(1 - linearProgress, 3);
        setAnimationProgress(easedProgress);
        if (linearProgress < 1) {
          frameId = requestAnimationFrame(step);
        }
      };

      frameId = requestAnimationFrame(step);
    };

    if (animationDelayMs > 0) {
      timeoutId = setTimeout(beginAnimation, animationDelayMs);
    } else {
      beginAnimation();
    }

    return () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [animated, animationDelayMs, animationDurationMs, animationSignature]);

  const scaleAnimatedValue = (value: number | null) => {
    if (value === null) return null;
    if (!animated) return value;
    return value * animationProgress;
  };

  const ringDefinitions = [
    ...(overallRing
      ? [
          {
            key: 'vitality-overall',
            boxBorderColor: overallRing.boxBorderColor,
            gradient: overallRing.gradient,
            max: overallRing.max,
            renderMode: overallRing.renderMode ?? 'arc',
            showScaleMarks: overallRing.showScaleMarks,
            strokeColor: overallRing.gradient[1],
            tickCount: overallRing.tickCount,
            tickVariant: overallRing.tickVariant,
            tipColor: overallRing.tipColor,
            trackColor: overallRing.trackColor,
            value: scaleAnimatedValue(overallRing.value),
          },
        ]
      : []),
    ...categories.slice(0, 3).map((category) => ({
      key: category.key,
      boxBorderColor: undefined,
      gradient: categoryGradients?.[category.key],
      max: category.max,
      renderMode: undefined,
      showScaleMarks: undefined,
      strokeColor: category.color,
      tickCount: undefined,
      tickVariant: undefined,
      tipColor: undefined,
      trackColor: categoryTrackColors?.[category.key] ?? category.tint,
      value: scaleAnimatedValue(category.value),
    })),
  ];
  const ringCount = Math.max(1, ringDefinitions.length);
  const strokeWidth =
    ringCount >= 4 ? (size >= 220 ? 12 : 10) : size >= 220 ? 16 : 14;
  const gap = ringCount >= 4 ? (size >= 220 ? 8 : 6) : size >= 220 ? 12 : 10;
  // With an overall ring, the category rings hug each other; only the green
  // outer ring keeps the full gap to the ring below it.
  const categoryGap = overallRing ? 2 : gap;
  const outerRadius = size / 2 - strokeWidth / 2 - 6;
  const ringRadii: number[] = [];
  let nextRadius = outerRadius;
  ringDefinitions.forEach((_, index) => {
    if (index > 0) {
      nextRadius -= strokeWidth + (index === 1 ? gap : categoryGap);
    }
    ringRadii.push(nextRadius);
  });
  const innerRadius = ringRadii[ringRadii.length - 1] ?? outerRadius;
  const displayedScore =
    score === null
      ? null
      : animated
        ? Math.round(score * animationProgress)
        : score;
  const showCenterLoader =
    showCenterLoaderWhileAnimating &&
    animated &&
    score !== null &&
    animationProgress < 0.14;
  const useLightCenterText = centerFill === 'transparent';
  const valueLabel = displayedScore === null ? '?' : String(displayedScore);
  const scoreHasThreeDigits = valueLabel.length >= 3;
  const centerSize = Math.max(52, (innerRadius - strokeWidth / 2 - 3) * 2);
  const scoreFontSize = Math.max(
    24,
    Math.min(centerSize * (scoreHasThreeDigits ? 0.38 : 0.42), 36),
  );
  const scoreLineHeight = Math.max(scoreFontSize + 4, scoreFontSize * 1.08);

  return (
    <View style={styles.shell} testID={testID}>
      {dialHeader ? <View style={styles.dialHeader}>{dialHeader}</View> : null}

      <View style={[styles.dial, { width: size, height: size }]}>
        <Svg height={size} width={size}>
          {ringDefinitions.map((ring, index) => {
            const radius = ringRadii[index];
            const circumference = 2 * Math.PI * radius;
            const ratio = clampRatio(ring.value, ring.max);
            const dashOffset = circumference - circumference * ratio;
            const tickCount = Math.max(
              12,
              Math.round(ring.tickCount ?? ring.max),
            );
            const majorTickEvery =
              tickCount >= 80 ? 5 : tickCount >= 40 ? 4 : 3;
            const activeTickCount = Math.round(ratio * tickCount);
            const tickStrokeWidth = Math.max(2, strokeWidth * 0.26);

            if (ring.renderMode === 'ticks' && ring.tickVariant === 'boxes') {
              // V4: a thicker, gapless ring of 1-point boxes separated by
              // border lines. Box boundaries start at 12 o'clock, so with a
              // tickCount of 100 the 0 mark sits at the top and the 50
              // boundary lands exactly at the bottom. Every 10-point boundary
              // is white.
              const boxStrokeWidth = strokeWidth * 1.5;
              const boxRadius = size / 2 - boxStrokeWidth / 2 - 1;
              const boxCircumference = 2 * Math.PI * boxRadius;
              const boxBorderColor = ring.boxBorderColor ?? '#2C3A28';
              const decadeStep = tickCount % 10 === 0 ? tickCount / 10 : 0;
              // Snap the fill to whole boxes so the animation lights each box
              // up as a solid unit instead of sweeping through it.
              const steppedRatio =
                Math.floor(ratio * tickCount + 1e-6) / tickCount;

              return (
                <Fragment key={ring.key}>
                  <Circle
                    cx={size / 2}
                    cy={size / 2}
                    fill="none"
                    r={boxRadius}
                    stroke={ring.trackColor}
                    strokeWidth={boxStrokeWidth}
                  />
                  {steppedRatio > 0 ? (
                    <Circle
                      cx={size / 2}
                      cy={size / 2}
                      fill="none"
                      r={boxRadius}
                      rotation="-90"
                      origin={`${size / 2}, ${size / 2}`}
                      stroke={ring.gradient?.[1] ?? ring.strokeColor}
                      strokeDasharray={boxCircumference}
                      strokeDashoffset={boxCircumference * (1 - steppedRatio)}
                      strokeLinecap="butt"
                      strokeWidth={boxStrokeWidth}
                    />
                  ) : null}
                  {Array.from({ length: tickCount }).map((_, boxIndex) => {
                    const isDecadeBorder =
                      decadeStep > 0 && boxIndex % decadeStep === 0;
                    const angle = -90 + (360 * boxIndex) / tickCount;
                    const innerPoint = polarToCartesian(
                      size / 2,
                      boxRadius - boxStrokeWidth / 2,
                      angle,
                    );
                    const outerPoint = polarToCartesian(
                      size / 2,
                      boxRadius + boxStrokeWidth / 2,
                      angle,
                    );

                    return (
                      <Line
                        key={`${ring.key}-border-${boxIndex}`}
                        stroke={isDecadeBorder ? '#FFFFFF' : boxBorderColor}
                        strokeWidth={isDecadeBorder ? 2.6 : 1}
                        x1={innerPoint.x}
                        x2={outerPoint.x}
                        y1={innerPoint.y}
                        y2={outerPoint.y}
                      />
                    );
                  })}
                </Fragment>
              );
            }

            if (ring.renderMode === 'ticks') {
              const isBars = ring.tickVariant === 'bars';
              const isDots = ring.tickVariant === 'dots';
              // Bars fill ~80% of the pitch between segments — tight gaps like
              // the dial bezel.
              const barStrokeWidth =
                ((2 * Math.PI * radius) / tickCount) * 0.8;
              const tipIndex =
                ring.tipColor && ring.value !== null
                  ? Math.min(activeTickCount, tickCount - 1)
                  : -1;
              // One scale mark per 10 points (0, 10 … 90); 0 disables them.
              const scaleMarkStep =
                ring.showScaleMarks && tickCount % 10 === 0
                  ? tickCount / 10
                  : 0;

              return (
                <Fragment key={ring.key}>
                  {Array.from({ length: tickCount }).map((_, tickIndex) => {
                    const isMajorTick = tickIndex % majorTickEvery === 0;
                    const isScaleMark =
                      scaleMarkStep > 0 && tickIndex % scaleMarkStep === 0;
                    const angle = -90 + (360 * tickIndex) / tickCount;
                    const innerFactor = isBars
                      ? isScaleMark
                        ? 0.75
                        : 0.55
                      : isDots
                        ? isScaleMark
                          ? 0.55
                          : 0.3
                        : isMajorTick
                          ? 0.48
                          : 0.28;
                    const outerFactor = isBars
                      ? isScaleMark
                        ? 0.85
                        : 0.65
                      : isDots
                        ? isScaleMark
                          ? 0.65
                          : 0.38
                        : isMajorTick
                          ? 0.58
                          : 0.36;
                    const innerPoint = polarToCartesian(
                      size / 2,
                      radius - strokeWidth * innerFactor,
                      angle,
                    );
                    const outerPoint = polarToCartesian(
                      size / 2,
                      radius + strokeWidth * outerFactor,
                      angle,
                    );
                    // The fill sweeps darker → lighter toward the progress tip
                    // on the bars/dots variants; legacy ticks stay one solid.
                    let tickColor: string;
                    if (tickIndex >= activeTickCount) {
                      tickColor = ring.trackColor;
                    } else if ((isBars || isDots) && ring.gradient) {
                      tickColor = interpolateHexColor(
                        ring.gradient[0],
                        ring.gradient[1],
                        activeTickCount <= 1
                          ? 1
                          : tickIndex / (activeTickCount - 1),
                      );
                    } else {
                      tickColor = ring.gradient?.[0] ?? ring.strokeColor;
                    }
                    if (isScaleMark || tickIndex === tipIndex) {
                      tickColor = ring.tipColor ?? '#FFFFFF';
                    }

                    return (
                      <Line
                        key={`${ring.key}-tick-${tickIndex}`}
                        stroke={tickColor}
                        // Scale marks on bars render as thin edge lines, not
                        // full-width white blocks.
                        strokeLinecap={isBars && !isScaleMark ? 'butt' : 'round'}
                        strokeWidth={
                          isBars
                            ? isScaleMark
                              ? tickStrokeWidth + 0.6
                              : barStrokeWidth
                            : isDots || !isMajorTick
                              ? tickStrokeWidth
                              : tickStrokeWidth + 0.8
                        }
                        x1={innerPoint.x}
                        x2={outerPoint.x}
                        y1={innerPoint.y}
                        y2={outerPoint.y}
                      />
                    );
                  })}
                </Fragment>
              );
            }

            return (
              <Fragment key={ring.key}>
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  fill="none"
                  r={radius}
                  stroke={ring.trackColor}
                  strokeWidth={strokeWidth}
                />
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  fill="none"
                  r={radius}
                  rotation="-90"
                  origin={`${size / 2}, ${size / 2}`}
                  stroke={ring.gradient?.[0] ?? ring.strokeColor}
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
            centerFill === 'transparent' ? styles.centerCoreFlat : null,
            {
              width: centerSize,
              height: centerSize,
              borderRadius: centerSize / 2,
              backgroundColor: centerFill,
            },
          ]}
        >
          {showCenterLoader ? (
            <ActivityIndicator
              color={overallRing?.gradient[1] ?? '#0F172A'}
              size="small"
            />
          ) : (
            <>
              <Text
                style={[
                  styles.centerValue,
                  useLightCenterText ? styles.centerValueLight : null,
                  centerTextColor ? { color: centerTextColor } : null,
                  { fontSize: scoreFontSize, lineHeight: scoreLineHeight },
                ]}
              >
                {valueLabel}
              </Text>
              {overallRing ? (
                <Text
                  style={[
                    styles.centerOutOf,
                    useLightCenterText ? styles.centerOutOfLight : null,
                    centerMutedTextColor ? { color: centerMutedTextColor } : null,
                  ]}
                >
                  /{overallRing.max}
                </Text>
              ) : null}
              {centerFooter}
            </>
          )}
        </View>
      </View>

      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      {dialFooter ? <View style={styles.dialFooter}>{dialFooter}</View> : null}

      {showLegend ? (
        <View style={styles.legend}>
          {categories.slice(0, 3).map((category) => (
            <View
              key={category.key}
              style={[styles.legendChip, { backgroundColor: category.tint }]}
            >
              <View style={[styles.legendDot, { backgroundColor: category.color }]} />
              <Text style={styles.legendLabel}>{category.shortLabel}</Text>
              <Text style={[styles.legendValue, { color: category.color }]}>
                {category.value === null
                  ? '—'
                  : animated
                    ? Math.round(category.value * animationProgress)
                    : category.value}
                <Text style={styles.legendScale}>/{category.max}</Text>
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignItems: 'center',
    gap: 14,
  },
  dialHeader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dial: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialFooter: {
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
  centerCoreFlat: {
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  centerValue: {
    color: '#0F140E',
    fontWeight: '900',
    textAlign: 'center',
  },
  centerValueLight: {
    color: '#F8FAFC',
  },
  centerOutOf: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerOutOfLight: {
    color: '#CBD5E1',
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
