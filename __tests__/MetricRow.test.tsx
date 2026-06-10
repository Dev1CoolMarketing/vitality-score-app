import { act, fireEvent, render } from '@testing-library/react-native';

import MetricRow from '@/components/vitality/MetricRow';
import { findMetricDescriptor } from '@/components/vitality/config';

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
        previousPageX: previousX,
        previousPageY: 0,
        startPageX: startX,
        startPageY: 0,
        touchActive: true,
      },
    ],
  },
});

describe('MetricRow drag behavior', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('holds and advances values predictably while dragging', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        metricId="energyLevels"
        onChange={onChange}
        onOpenDescription={jest.fn()}
        value={null}
      />,
    );

    const slider = getByTestId('metric-energyLevels-slider');
    fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 100 } } });

    act(() => {
      slider.props.onResponderGrant(
        buildResponderEvent({ currentX: 45, startX: 45, timestamp: 0 }),
      );
      slider.props.onResponderMove(
        buildResponderEvent({
          currentX: 54,
          previousX: 45,
          startX: 45,
          timestamp: 1,
        }),
      );
      slider.props.onResponderMove(
        buildResponderEvent({
          currentX: 61,
          previousX: 54,
          startX: 45,
          timestamp: 2,
        }),
      );
      slider.props.onResponderRelease(
        buildResponderEvent({
          currentX: 61,
          previousX: 61,
          startX: 45,
          timestamp: 3,
        }),
      );
    });

    expect(onChange.mock.calls.map(([nextValue]: [number]) => nextValue)).toEqual([
      5,
      6,
    ]);
    expect(getByTestId('metric-energyLevels-slider').props.accessibilityValue.now).toBe(6);
  });
});
