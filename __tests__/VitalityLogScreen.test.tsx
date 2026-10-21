import { fireEvent, render, type RenderAPI } from '@testing-library/react-native';
import { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

import VitalityLogScreen from '@/components/vitality/VitalityLogScreen';
import { vitalityCategories } from '@/components/vitality/config';
import { buildEmptyEnergyScores, vitalityMetricOrder } from '@/lib/vitality';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const createProps = (viewportWidth = 1280) => ({
  initialTracking: {
    preferences: {},
    testosteroneLevel: '',
    exerciseDurationMinutes: '',
    exerciseIntensity: '',
    sleepHours: '',
    stressLevel: '',
    weightLbs: '',
    notes: '',
  },
  initialValues: buildEmptyEnergyScores(),
  onClose: jest.fn(),
  onSave: jest.fn(),
  onToggleTrackingPreference: jest.fn(),
  viewportWidth,
});

// Each metric must be rated before the "Next" button is enabled, so advancing
// now rates the current step's metric before moving on.
const advanceSteps = (screen: RenderAPI, count: number) => {
  for (let step = 0; step < count; step += 1) {
    const metricId = vitalityMetricOrder[step];
    if (metricId) {
      fireEvent(screen.getByTestId(`metric-${metricId}-slider`), 'accessibilityAction', {
        nativeEvent: { actionName: 'increment' },
      });
    }
    fireEvent.press(screen.getByTestId('vitality-next'));
  }
};

describe('VitalityLogScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('blocks advancing until the current metric is rated', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    expect(screen.getByTestId('vitality-next')).toBeDisabled();
  });

  it('requires all ten metrics before submitting', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    advanceSteps(screen, 10);
    fireEvent.press(screen.getByTestId('vitality-save'));

    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        erectionStrength: 1,
        sleepQuality: 1,
      }),
      expect.any(Object),
    );
  });

  it('updates state when a vitality level is selected', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    expect(
      screen.getByText(/choose the level that best matches today/i),
    ).toBeTruthy();

    fireEvent(screen.getByTestId('metric-erectionStrength-slider'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });

    expect(screen.getByText(/larger but not firm/i)).toBeTruthy();
    expect(
      screen.getByTestId('metric-erectionStrength-slider').props.accessibilityValue.now,
    ).toBe(1);
  });

  it('opens the description modal from the info button', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    fireEvent.press(screen.getByTestId('metric-erectionStrength-info'));

    expect(screen.getByTestId('description-dialog-scroll')).toBeTruthy();
    expect(screen.getAllByText(/firmness and staying power of your erections/i).length).toBeGreaterThan(0);
    expect(screen.queryByText('Sex Drive / Libido')).toBeNull();

    fireEvent.press(screen.getByTestId('description-dialog-dismiss'));

    expect(
      screen.queryByText(
        /achieve and maintain erections firm enough for pleasurable sexual activity/i,
      ),
    ).toBeNull();
  });

  it('renders the additional libido copy and citations inside the dialog', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    advanceSteps(screen, 2);
    fireEvent.press(screen.getByTestId('metric-libido-info'));

    expect(
      screen.getByText(
        'Libido and Male Vitality',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Citations and References')).toBeTruthy();
    expect(
      screen.getByText(/the testosterone connection/i),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /the relationship between libido and testosterone levels in aging men/i,
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Morning Erections and Male Vitality')).toBeNull();
  });

  it('renders the additional sexual thoughts copy and citations inside the dialog', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    advanceSteps(screen, 3);
    fireEvent.press(screen.getByTestId('metric-sexualThoughts-info'));

    expect(
      screen.getAllByText('Spontaneous Sexual Thoughts / Fantasies').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/spontaneous = unprompted, unaided, and unstimulated/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'Spontaneous Sexual Thoughts and Male Vitality',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Morning Erections and Male Vitality')).toBeNull();
  });

  it('supports keyboard navigation within the meter', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    fireEvent(screen.getByTestId('metric-erectionStrength-slider'), 'keyDown', {
      nativeEvent: { key: 'ArrowRight' },
    });

    expect(
      screen.getByTestId('metric-erectionStrength-slider').props.accessibilityValue.now,
    ).toBe(1);
  });

  it('keeps the meter touch area large enough on mobile', () => {
    const props = createProps(390);
    const screen = render(<VitalityLogScreen {...props} />);

    const sliderVisualStyle = StyleSheet.flatten(
      screen.getByTestId('metric-erectionStrength-slider-visual').props.style,
    );

    expect(sliderVisualStyle.minHeight).toBeGreaterThanOrEqual(44);
  });

  it('expands the question-step drag area only above the footer', () => {
    const props = createProps(390);
    const screen = render(<VitalityLogScreen {...props} />);

    const scrollStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-scroll').props.style,
    );
    const contentStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-scroll').props.contentContainerStyle,
    );
    const questionCardStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-question-card').props.style,
    );
    const sliderStyle = StyleSheet.flatten(
      screen.getByTestId('metric-erectionStrength-slider').props.style,
    );

    expect(scrollStyle.flex).toBe(1);
    expect(contentStyle.flexGrow).toBe(1);
    expect(questionCardStyle.flex).toBe(1);
    expect(sliderStyle.flex).toBe(1);
    expect(screen.getByTestId('vitality-footer-nav')).toBeTruthy();
    expect(screen.getByTestId('vitality-back')).toBeTruthy();
    expect(screen.getByTestId('vitality-next')).toBeTruthy();
  });

  it('keeps skipped unanswered progress bars empty', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    fireEvent.press(screen.getByTestId('vitality-progress-7'));

    const skippedSegmentStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-0').props.style,
    );
    const activeSegmentStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-7').props.style,
    );

    expect(skippedSegmentStyle.backgroundColor).toBe(
      vitalityCategories[0]?.accentTint,
    );
    expect(activeSegmentStyle.backgroundColor).toBe(
      vitalityCategories[2]?.accentColor,
    );
  });

  it('starts a re-assessment with an unfilled bar and glows the current step', () => {
    const props = createProps();
    const previousScores = vitalityMetricOrder.reduce(
      (scores, metricId) => ({ ...scores, [metricId]: 5 }),
      buildEmptyEnergyScores(),
    );
    const screen = render(
      <VitalityLogScreen {...props} initialValues={previousScores} />,
    );

    // Pre-filled from the previous assessment, but not yet reviewed this time.
    const upcomingStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-1').props.style,
    );
    expect(upcomingStyle.backgroundColor).toBe(vitalityCategories[0]?.accentTint);

    // The step you're on stays filled and carries the glow.
    const activeStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-0').props.style,
    );
    expect(activeStyle.backgroundColor).toBe(vitalityCategories[0]?.accentColor);
    expect(activeStyle.shadowColor).toBe('#7CC07C');

    // Advancing past a kept value fills the step behind you and moves the glow.
    fireEvent.press(screen.getByTestId('vitality-next'));

    const reviewedStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-0').props.style,
    );
    const nextActiveStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-progress-1').props.style,
    );

    expect(reviewedStyle.backgroundColor).toBe(vitalityCategories[0]?.accentColor);
    expect(reviewedStyle.shadowColor).toBeUndefined();
    expect(nextActiveStyle.shadowColor).toBe('#7CC07C');
  });

  it('opens optional tracking options and toggles a preference', () => {
    const props = createProps();
    const screen = render(<VitalityLogScreen {...props} />);

    advanceSteps(screen, 10);
    expect(screen.getByTestId('optional-tracking-option-includeSleep')).toBeTruthy();
    fireEvent.press(screen.getByTestId('optional-tracking-option-includeSleep'));

    expect(props.onToggleTrackingPreference).toHaveBeenCalledWith(
      'includeSleep',
    );
  });

  it('skips optional tracking during onboarding and never shows testosterone collection', () => {
    const props = createProps();
    const screen = render(
      <VitalityLogScreen {...props} skipOptionalTracking />,
    );

    advanceSteps(screen, 9);
    fireEvent(screen.getByTestId('metric-sleepQuality-slider'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });

    expect(screen.getByTestId('vitality-save')).toBeTruthy();
    expect(screen.queryByTestId('optional-tracking-option-includeTestosterone')).toBeNull();
    fireEvent.press(screen.getByTestId('vitality-save'));
    expect(props.onSave).toHaveBeenCalled();
  });

  it('keeps mobile users on optional tracking when toggling an option', () => {
    const props = createProps(390);
    const screen = render(<VitalityLogScreen {...props} />);

    expect(screen.getByTestId('vitality-progress-0')).toBeTruthy();
    expect(screen.getByTestId('vitality-progress-9')).toBeTruthy();

    advanceSteps(screen, 10);

    expect(screen.queryByTestId('vitality-progress-0')).toBeNull();
    expect(
      screen.queryByText(/use the vitality meter below to rate this signal/i),
    ).toBeNull();

    expect(screen.getByTestId('optional-tracking-option-includeSleep')).toBeTruthy();

    fireEvent.press(screen.getByTestId('optional-tracking-option-includeSleep'));

    expect(props.onToggleTrackingPreference).toHaveBeenCalledWith(
      'includeSleep',
    );
    expect(screen.getByTestId('optional-tracking-option-includeSleep')).toBeTruthy();
  });

  it('keeps optional tracking on the non-expanded scroll layout', () => {
    const props = createProps(390);
    const screen = render(<VitalityLogScreen {...props} />);

    advanceSteps(screen, 10);

    const contentStyle = StyleSheet.flatten(
      screen.getByTestId('vitality-scroll').props.contentContainerStyle,
    );

    expect(contentStyle.flexGrow).toBeUndefined();
    expect(screen.queryByTestId('vitality-question-card')).toBeNull();
    expect(screen.getByTestId('vitality-footer-nav')).toBeTruthy();
  });
});
