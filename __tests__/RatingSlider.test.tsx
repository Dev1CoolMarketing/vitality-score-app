import { act, fireEvent, render } from '@testing-library/react-native';

import RatingSlider from '@/components/shared/RatingSlider';

const buildResponderEvent = ({
  currentX,
  previousX = currentX,
  startX = currentX,
  timestamp = 0,
}: {
  currentX: number;
  previousX?: number;
  startX?: number;
  timestamp?: number;
}) => ({
  nativeEvent: { locationX: currentX },
  touchHistory: {
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: timestamp,
    numberActiveTouches: 1,
    touchBank: [
      {
        currentPageX: currentX,
        currentPageY: 0,
        // PanResponder's centroid math only counts touches whose timestamps
        // moved past its high-water mark; without these, gestureState.dx
        // stays 0 and the delta-anchored drag can't advance.
        currentTimeStamp: timestamp,
        previousPageX: previousX,
        previousPageY: 0,
        previousTimeStamp: Math.max(0, timestamp - 1),
        startPageX: startX,
        startPageY: 0,
        startTimeStamp: 0,
        touchActive: true,
      },
    ],
  },
});

describe('RatingSlider drag behavior', () => {
  it('uses the shared drag controller for 1-5 mood slider ranges', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <RatingSlider
        label="Overall mood (1-5)"
        max={5}
        min={1}
        onChange={onChange}
        showThumbValue
        testID="dose-mood-slider"
        value={null}
        visualSize="large"
      />,
    );

    const slider = getByTestId('dose-mood-slider');
    fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 100 } } });

    act(() => {
      slider.props.onResponderGrant(
        buildResponderEvent({ currentX: 38, startX: 38, timestamp: 0 }),
      );
      slider.props.onResponderMove(
        buildResponderEvent({
          currentX: 49,
          previousX: 38,
          startX: 38,
          timestamp: 1,
        }),
      );
      slider.props.onResponderMove(
        buildResponderEvent({
          currentX: 70,
          previousX: 49,
          startX: 38,
          timestamp: 2,
        }),
      );
      slider.props.onResponderRelease(
        buildResponderEvent({
          currentX: 70,
          previousX: 70,
          startX: 38,
          timestamp: 3,
        }),
      );
    });

    expect(onChange.mock.calls.map(([nextValue]: [number]) => nextValue)).toEqual([
      3,
      4,
    ]);
    expect(getByTestId('dose-mood-slider').props.accessibilityValue.now).toBe(4);
  });
});
