import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import MetricRow, {
  VITALITY_METER_COMPACT_MAX_WIDTH,
  VITALITY_METER_GESTURE_TUNING,
  getVitalityMeterGestureTuning,
  getVitalityMeterLayout,
} from '@/components/vitality/MetricRow';
import { findMetricDescriptor } from '@/components/vitality/config';

describe('MetricRow layout parity', () => {
  it('uses the compact website geometry at phone widths', () => {
    const { getByTestId } = render(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        metricId="energyLevels"
        onChange={jest.fn()}
        onOpenDescription={jest.fn()}
        value={7}
        viewportWidth={390}
      />,
    );

    const sliderVisualStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-slider-visual').props.style,
    );
    const towerRowStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-tower-row').props.style,
    );
    const tallestTowerStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-tower-10').props.style,
    );

    expect(sliderVisualStyle.minHeight).toBe(120);
    expect(sliderVisualStyle.paddingHorizontal).toBe(14);
    expect(sliderVisualStyle.paddingTop).toBe(0);
    expect(towerRowStyle.minHeight).toBe(112);
    expect(towerRowStyle.gap).toBe(5);
    expect(tallestTowerStyle.height).toBe(97);
    expect(tallestTowerStyle.borderTopLeftRadius).toBe(14);
    expect(tallestTowerStyle.borderBottomLeftRadius).toBe(8);
    expect(tallestTowerStyle.paddingBottom).toBe(8);
  });

  it('keeps the larger native geometry on wider layouts', () => {
    const { getByTestId } = render(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        metricId="energyLevels"
        onChange={jest.fn()}
        onOpenDescription={jest.fn()}
        value={7}
        viewportWidth={820}
      />,
    );

    const sliderVisualStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-slider-visual').props.style,
    );
    const towerRowStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-tower-row').props.style,
    );
    const tallestTowerStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-tower-10').props.style,
    );

    expect(sliderVisualStyle.minHeight).toBe(150);
    expect(sliderVisualStyle.paddingHorizontal).toBe(16);
    expect(sliderVisualStyle.paddingTop).toBe(4);
    expect(towerRowStyle.minHeight).toBe(136);
    expect(towerRowStyle.gap).toBe(6);
    expect(tallestTowerStyle.height).toBe(128);
    expect(tallestTowerStyle.borderTopLeftRadius).toBe(18);
    expect(tallestTowerStyle.borderBottomLeftRadius).toBe(10);
    expect(tallestTowerStyle.paddingBottom).toBe(12);
  });

  it('expands the outer gesture wrapper without changing the visible meter geometry', () => {
    const { getByTestId } = render(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        expandGestureArea
        metricId="energyLevels"
        onChange={jest.fn()}
        onOpenDescription={jest.fn()}
        value={7}
        viewportWidth={390}
      />,
    );

    const sliderStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-slider').props.style,
    );
    const sliderVisualStyle = StyleSheet.flatten(
      getByTestId('metric-energyLevels-slider-visual').props.style,
    );

    expect(sliderStyle.flex).toBe(1);
    expect(sliderVisualStyle.minHeight).toBe(120);
    expect(sliderVisualStyle.paddingHorizontal).toBe(14);
    expect(sliderVisualStyle.paddingTop).toBe(0);
  });
});

describe('MetricRow interactions', () => {
  it('still responds to accessibility increment/decrement actions', () => {
    const onChange = jest.fn();
    const { getByTestId, rerender } = render(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        metricId="energyLevels"
        onChange={onChange}
        onOpenDescription={jest.fn()}
        value={5}
        viewportWidth={390}
      />,
    );

    const slider = getByTestId('metric-energyLevels-slider');

    fireEvent(slider, 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });

    expect(onChange).toHaveBeenLastCalledWith(6);

    rerender(
      <MetricRow
        accentColor="#F97316"
        accentTint="#FFEDD5"
        descriptor={findMetricDescriptor('energyLevels')}
        metricId="energyLevels"
        onChange={onChange}
        onOpenDescription={jest.fn()}
        value={6}
        viewportWidth={390}
      />,
    );

    fireEvent(getByTestId('metric-energyLevels-slider'), 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });

    expect(onChange).toHaveBeenLastCalledWith(5);
  });

  it('exports the gesture tuning used to avoid over-capturing vertical scroll', () => {
    expect(getVitalityMeterLayout(VITALITY_METER_COMPACT_MAX_WIDTH)).toBe(
      getVitalityMeterLayout(390),
    );
    expect(getVitalityMeterLayout(VITALITY_METER_COMPACT_MAX_WIDTH + 1)).not.toBe(
      getVitalityMeterLayout(390),
    );
    expect(VITALITY_METER_GESTURE_TUNING).toEqual({
      horizontalActivationOffsetPx: 6,
      tapMaxDistancePx: 8,
      verticalFailOffsetPx: 12,
    });
    // Android activates horizontal intent sooner and tolerates more vertical wobble, so a
    // parent ScrollView cannot steal the drag. Asserted through the selector because
    // Platform.OS is 'ios' under jest.
    expect(getVitalityMeterGestureTuning('android')).toEqual({
      horizontalActivationOffsetPx: 2,
      tapMaxDistancePx: 14,
      verticalFailOffsetPx: 24,
    });
  });
});
