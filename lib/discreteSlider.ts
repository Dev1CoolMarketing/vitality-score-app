// Centralized slider feel defaults. Tweak here to fine-tune drag/slide behavior
// across vitality/activity sliders and the dose mood slider.
export const DISCRETE_SLIDER_TUNING = Object.freeze({
  // A wider hysteresis band reduces value flapping on the iOS simulator
  // while the shared animated drag path keeps the thumb motion smooth.
  snapThreshold: 0.55,
  releaseSettleDurationMs: 90,
  vibrationDurationMs: 10,
});

export const DEFAULT_DISCRETE_SLIDER_SNAP_THRESHOLD =
  DISCRETE_SLIDER_TUNING.snapThreshold;

export const clampDiscreteSliderValue = (
  value: number,
  min: number,
  max: number,
) => {
  'worklet';
  return Math.max(min, Math.min(max, value));
};

export const getDiscreteSliderRatio = (
  value: number,
  min: number,
  max: number,
) => {
  'worklet';
  if (max === min) {
    return 0;
  }
  return (
    (clampDiscreteSliderValue(value, min, max) - min) /
    Math.max(1, max - min)
  );
};

export const getDiscreteSliderRawValueFromTrackPosition = (
  x: number,
  trackWidth: number,
  min: number,
  max: number,
) => {
  'worklet';
  if (trackWidth <= 0) {
    return min;
  }
  const clampedX = Math.max(0, Math.min(trackWidth, x));
  const ratio = clampedX / trackWidth;
  return clampDiscreteSliderValue(min + ratio * (max - min), min, max);
};

export const getStableRoundedSliderValue = ({
  rawValue,
  lastRoundedValue,
  min,
  max,
  snapThreshold = DEFAULT_DISCRETE_SLIDER_SNAP_THRESHOLD,
}: {
  rawValue: number;
  lastRoundedValue: number;
  min: number;
  max: number;
  snapThreshold?: number;
}) => {
  'worklet';
  const clampedRawValue = clampDiscreteSliderValue(rawValue, min, max);
  const clampedLastValue = clampDiscreteSliderValue(lastRoundedValue, min, max);

  if (Math.abs(clampedRawValue - clampedLastValue) < snapThreshold) {
    return clampedLastValue;
  }

  return clampDiscreteSliderValue(Math.round(clampedRawValue), min, max);
};

export const getDiscreteSliderThumbOffset = ({
  trackWidth,
  thumbSize,
  ratio,
}: {
  trackWidth: number;
  thumbSize: number;
  ratio: number;
}) => {
  'worklet';
  if (trackWidth <= 0) {
    return 0;
  }

  return Math.max(
    0,
    Math.min(trackWidth - thumbSize, trackWidth * ratio - thumbSize / 2),
  );
};
