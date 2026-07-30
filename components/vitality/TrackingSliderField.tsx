import { useMemo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import {
  sliderTrackWebStyle,
  useDiscreteSliderController,
} from '@/hooks/useDiscreteSliderController';
import { DISCRETE_SLIDER_TUNING } from '@/lib/discreteSlider';
import type { AppPalette } from '@/lib/theme/appTheme';

type TrackingSliderFieldProps = {
  accentColor: string;
  accentTint: string;
  errorMessage?: string;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  selectedDescriptors?: Record<number, string>;
  value: number | null;
};

const THUMB_SIZE = 40;
const TRACK_HEIGHT = 18;

const toScoreColor = (value: number, min: number, max: number) => {
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = (clamped - min) / Math.max(1, max - min);
  const start = { r: 239, g: 68, b: 68 };
  const mid = { r: 250, g: 204, b: 21 };
  const end = { r: 34, g: 197, b: 94 };
  const mix = (from: number, to: number, t: number) =>
    Math.round(from + (to - from) * t);
  const segment = ratio <= 0.5 ? 'low' : 'high';
  const localRatio = ratio <= 0.5 ? ratio / 0.5 : (ratio - 0.5) / 0.5;
  const from = segment === 'low' ? start : mid;
  const to = segment === 'low' ? mid : end;
  return `#${[
    mix(from.r, to.r, localRatio),
    mix(from.g, to.g, localRatio),
    mix(from.b, to.b, localRatio),
  ]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
};

export default function TrackingSliderField({
  accentColor,
  accentTint,
  errorMessage,
  label,
  max,
  min,
  onChange,
  selectedDescriptors,
  value,
}: TrackingSliderFieldProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const {
    displayInteger,
    fillWidth,
    isDragging,
    panHandlers,
    setTrackWidth,
    thumbLeft,
  } = useDiscreteSliderController({
    max,
    min,
    onChange,
    snapThreshold: DISCRETE_SLIDER_TUNING.snapThreshold,
    thumbSize: THUMB_SIZE,
    value,
  });
  const roundedActiveValue = displayInteger ?? value ?? min;
  const fillColor =
    value === null && displayInteger === null
      ? '#C9C2B1'
      : toScoreColor(roundedActiveValue, min, max);
  const selectedDescriptor =
    value === null && displayInteger === null
      ? null
      : selectedDescriptors?.[roundedActiveValue] ?? `${roundedActiveValue}/${max}`;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <View
          style={[
            styles.valuePill,
            value !== null && {
              borderColor: accentColor,
              backgroundColor: accentTint,
            },
          ]}
        >
          <Text
            style={[
              styles.valuePillLabel,
              value !== null && { color: accentColor },
            ]}
          >
            {value === null && displayInteger === null
              ? 'Not set'
              : `${roundedActiveValue}/${max}`}
          </Text>
        </View>
      </View>

      <View
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        style={[styles.sliderTrack, sliderTrackWebStyle]}
        {...panHandlers}
      >
        <View pointerEvents="none" style={styles.sliderRail}>
          <Animated.View
            style={[
              styles.sliderRailFill,
              { width: fillWidth, backgroundColor: fillColor },
            ]}
          />
          <Animated.View
            style={[
              styles.sliderThumb,
              {
                left: thumbLeft,
                borderColor: fillColor,
                width: THUMB_SIZE,
                height: THUMB_SIZE,
                top: -(THUMB_SIZE - TRACK_HEIGHT) / 2,
              },
            ]}
          >
            <Text style={styles.sliderThumbValue}>
              {value === null && !isDragging
                ? '–'
                : String(roundedActiveValue)}
            </Text>
          </Animated.View>
        </View>
      </View>

      {selectedDescriptor ? (
        <Text style={[styles.selectedDescriptor, { color: accentColor }]}>
          {selectedDescriptor}
        </Text>
      ) : null}

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      gap: 10,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    label: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '700',
      flex: 1,
    },
    valuePill: {
      minWidth: 76,
      alignItems: 'center',
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    valuePillLabel: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    sliderRail: {
      height: TRACK_HEIGHT,
      borderRadius: 999,
      backgroundColor: palette.border,
      position: 'relative',
      overflow: 'visible',
      justifyContent: 'center',
    },
    sliderTrack: {
      paddingVertical: 18,
      justifyContent: 'center',
    },
    sliderRailFill: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: 999,
    },
    sliderThumb: {
      position: 'absolute',
      borderRadius: 999,
      borderWidth: 3,
      backgroundColor: palette.backgroundElevated,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#0F140E',
      shadowOpacity: 0.1,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    sliderThumbValue: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '800',
    },
    selectedDescriptor: {
      fontSize: 13,
      fontWeight: '700',
      lineHeight: 20,
      textAlign: 'center',
    },
    errorText: {
      color: palette.dangerText,
      fontSize: 13,
      lineHeight: 18,
    },
  });
