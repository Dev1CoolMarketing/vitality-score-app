import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  type GestureResponderHandlers,
  type ViewStyle,
} from 'react-native';

import {
  DISCRETE_SLIDER_TUNING,
  clampDiscreteSliderValue,
  getDiscreteSliderRawValueFromTrackPosition,
  getStableRoundedSliderValue,
} from '@/lib/discreteSlider';

type AnimatedScalar = Animated.AnimatedInterpolation<number> | number;

/** Merge into the slider track's style on every screen that spreads
    `panHandlers`: stops desktop browsers from hijacking the drag for text
    selection and touch browsers from turning it into a scroll. */
export const sliderTrackWebStyle: ViewStyle | null =
  Platform.OS === 'web'
    ? ({ touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle)
    : null;

type UseDiscreteSliderControllerOptions = {
  enableHaptics?: boolean;
  max: number;
  min: number;
  onChange: (value: number) => void;
  releaseSettleDurationMs?: number;
  snapThreshold?: number;
  thumbSize: number;
  value: number | null;
  vibrationDurationMs?: number;
};

type UseDiscreteSliderControllerResult = {
  displayInteger: number | null;
  fillWidth: AnimatedScalar;
  isDragging: boolean;
  panHandlers: GestureResponderHandlers;
  selectValue: (nextValue: number) => void;
  setTrackWidth: (nextWidth: number) => void;
  thumbLeft: AnimatedScalar;
};

export function useDiscreteSliderController({
  enableHaptics = false,
  max,
  min,
  onChange,
  releaseSettleDurationMs = DISCRETE_SLIDER_TUNING.releaseSettleDurationMs,
  snapThreshold = DISCRETE_SLIDER_TUNING.snapThreshold,
  thumbSize,
  value,
  vibrationDurationMs = DISCRETE_SLIDER_TUNING.vibrationDurationMs,
}: UseDiscreteSliderControllerOptions): UseDiscreteSliderControllerResult {
  const [trackWidth, setTrackWidthState] = useState(0);
  const [displayInteger, setDisplayInteger] = useState<number | null>(value);
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const roundedValueRef = useRef(value ?? min);
  const animatedRawValue = useRef(new Animated.Value(value ?? min)).current;

  const fillWidth = useMemo(() => {
    if (max === min || trackWidth <= 0) {
      return 0;
    }
    return animatedRawValue.interpolate({
      inputRange: [min, max],
      outputRange: [0, trackWidth],
      extrapolate: 'clamp',
    });
  }, [animatedRawValue, max, min, trackWidth]);

  const thumbLeft = useMemo(() => {
    if (max === min || trackWidth <= 0) {
      return 0;
    }
    return animatedRawValue.interpolate({
      inputRange: [min, max],
      outputRange: [0, Math.max(0, trackWidth - thumbSize)],
      extrapolate: 'clamp',
    });
  }, [animatedRawValue, max, min, thumbSize, trackWidth]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    roundedValueRef.current = value ?? min;
    setDisplayInteger(value);
    animatedRawValue.stopAnimation();
    animatedRawValue.setValue(value ?? min);
  }, [animatedRawValue, min, value]);

  const vibrate = useCallback(() => {
    if (!enableHaptics) return;
    (
      globalThis.navigator as
        | { vibrate?: (duration: number) => void }
        | undefined
    )?.vibrate?.(vibrationDurationMs);
  }, [enableHaptics, vibrationDurationMs]);

  const selectValue = useCallback(
    (nextValue: number) => {
      const clampedValue = clampDiscreteSliderValue(nextValue, min, max);
      if (
        clampedValue === roundedValueRef.current &&
        clampedValue === value
      ) {
        return;
      }
      if (clampedValue !== value) {
        vibrate();
      }
      roundedValueRef.current = clampedValue;
      setDisplayInteger(clampedValue);
      if (!isDraggingRef.current) {
        animatedRawValue.stopAnimation();
        animatedRawValue.setValue(clampedValue);
      }
      onChange(clampedValue);
    },
    [animatedRawValue, max, min, onChange, value, vibrate],
  );

  const handleSetFromX = useCallback(
    (x: number) => {
      if (trackWidth <= 0) return;
      const rawValue = getDiscreteSliderRawValueFromTrackPosition(
        x,
        trackWidth,
        min,
        max,
      );
      const nextRoundedValue = getStableRoundedSliderValue({
        rawValue,
        lastRoundedValue: roundedValueRef.current,
        min,
        max,
        snapThreshold,
      });
      animatedRawValue.setValue(rawValue);
      if (nextRoundedValue !== roundedValueRef.current) {
        selectValue(nextRoundedValue);
      }
    },
    [animatedRawValue, max, min, selectValue, snapThreshold, trackWidth],
  );

  const endDrag = useCallback(() => {
    isDraggingRef.current = false;
    setIsDragging(false);
    Animated.timing(animatedRawValue, {
      toValue: roundedValueRef.current,
      duration: releaseSettleDurationMs,
      useNativeDriver: false,
    }).start();
  }, [animatedRawValue, releaseSettleDurationMs]);

  const dragStartXRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          animatedRawValue.stopAnimation();
          isDraggingRef.current = true;
          setIsDragging(true);
          dragStartXRef.current = event.nativeEvent.locationX;
          handleSetFromX(dragStartXRef.current);
        },
        // locationX is relative to whatever element sits under the pointer,
        // which changes mid-drag on web (and whenever the pointer leaves the
        // track). Anchor to the grant position and follow the global delta.
        onPanResponderMove: (_event, gestureState) => {
          handleSetFromX(dragStartXRef.current + gestureState.dx);
        },
        onPanResponderRelease: endDrag,
        onPanResponderTerminate: endDrag,
      }),
    [endDrag, handleSetFromX],
  );

  const setTrackWidth = useCallback((nextWidth: number) => {
    setTrackWidthState((current) => (current === nextWidth ? current : nextWidth));
  }, []);

  return {
    displayInteger,
    fillWidth,
    isDragging,
    panHandlers: panResponder.panHandlers,
    selectValue,
    setTrackWidth,
    thumbLeft,
  };
}
