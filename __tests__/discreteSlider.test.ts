import {
  getDiscreteSliderThumbOffset,
  getDiscreteSliderRawValueFromTrackPosition,
  getStableRoundedSliderValue,
} from '@/lib/discreteSlider';

describe('discrete slider math', () => {
  it('keeps the previous rounded value inside the snap threshold', () => {
    expect(
      getStableRoundedSliderValue({
        rawValue: 4.52,
        lastRoundedValue: 4,
        min: 0,
        max: 10,
      }),
    ).toBe(4);
  });

  it('advances once the raw value clears the snap threshold', () => {
    expect(
      getStableRoundedSliderValue({
        rawValue: 4.56,
        lastRoundedValue: 4,
        min: 0,
        max: 10,
      }),
    ).toBe(5);
  });

  it('maps track positions into the slider range', () => {
    expect(getDiscreteSliderRawValueFromTrackPosition(-20, 100, 0, 10)).toBe(0);
    expect(getDiscreteSliderRawValueFromTrackPosition(50, 100, 0, 10)).toBe(5);
    expect(getDiscreteSliderRawValueFromTrackPosition(120, 100, 0, 10)).toBe(10);
  });

  it('keeps thumb offsets centered and clamped at both ends', () => {
    expect(
      getDiscreteSliderThumbOffset({
        trackWidth: 100,
        thumbSize: 40,
        ratio: 0,
      }),
    ).toBe(0);
    expect(
      getDiscreteSliderThumbOffset({
        trackWidth: 100,
        thumbSize: 40,
        ratio: 0.5,
      }),
    ).toBe(30);
    expect(
      getDiscreteSliderThumbOffset({
        trackWidth: 100,
        thumbSize: 40,
        ratio: 1,
      }),
    ).toBe(60);
  });

  it('rounds predictably on narrow ranges like the 1-5 mood slider', () => {
    expect(
      getStableRoundedSliderValue({
        rawValue: 3.54,
        lastRoundedValue: 3,
        min: 1,
        max: 5,
      }),
    ).toBe(3);
    expect(
      getStableRoundedSliderValue({
        rawValue: 3.56,
        lastRoundedValue: 3,
        min: 1,
        max: 5,
      }),
    ).toBe(4);
  });
});
