import { View as MockView } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';

import OnboardingFeatureWalkthroughModal from '@/components/auth/OnboardingFeatureWalkthroughModal';

jest.mock('react-native-gifted-charts', () => ({
  LineChart: (props: any) => <MockView {...props} />,
}));

jest.mock('react-native-ui-datepicker', () => 'DatePicker');

// The previews are hidden from assistive tech (they are illustrations), so
// queries that reach inside them have to opt in to hidden elements.
const HIDDEN = { includeHiddenElements: true } as const;

const createProps = () => ({
  onFinish: jest.fn(),
  visible: true,
});

/** Renders the modal and accepts the opening "see a demo?" prompt. */
const renderDemo = (props: ReturnType<typeof createProps>) => {
  const screen = render(<OnboardingFeatureWalkthroughModal {...props} />);
  fireEvent.press(screen.getByTestId('onboarding-demo-start'));
  return screen;
};

describe('OnboardingFeatureWalkthroughModal', () => {
  it('asks whether to see a demo before showing any slide', () => {
    const props = createProps();
    const screen = render(<OnboardingFeatureWalkthroughModal {...props} />);

    expect(screen.getByTestId('onboarding-demo-prompt')).toBeTruthy();
    expect(screen.getByText('Would you like to see a demo?')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-preview-home', HIDDEN)).toBeNull();

    fireEvent.press(screen.getByTestId('onboarding-demo-start'));
    expect(screen.queryByTestId('onboarding-demo-prompt')).toBeNull();
    expect(screen.getByTestId('onboarding-preview-home', HIDDEN)).toBeTruthy();
  });

  it('finishes without the tour when the demo is skipped', () => {
    const props = createProps();
    const screen = render(<OnboardingFeatureWalkthroughModal {...props} />);

    fireEvent.press(screen.getByTestId('onboarding-demo-skip'));
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('onboarding-preview-home', HIDDEN)).toBeNull();
  });

  it('asks again each time the modal reopens', () => {
    const props = createProps();
    const screen = renderDemo(props);
    expect(screen.getByTestId('onboarding-preview-home', HIDDEN)).toBeTruthy();

    screen.rerender(<OnboardingFeatureWalkthroughModal {...props} visible={false} />);
    screen.rerender(<OnboardingFeatureWalkthroughModal {...props} visible />);
    expect(screen.getByTestId('onboarding-demo-prompt')).toBeTruthy();
  });

  // The user has just seen their real score; a sample number on the demo ring
  // would read as theirs.
  it('shows "?" instead of a sample score on the Home slide ring', () => {
    const props = createProps();
    const screen = renderDemo(props);

    const ring = within(screen.getByTestId('vitality-hero-rings', HIDDEN));
    expect(ring.getByText('?', HIDDEN)).toBeTruthy();
  });

  // The previews hold real buttons; assistive tech must get one labelled image
  // per step instead of controls that do nothing.
  it('exposes each preview to assistive tech as a single labelled image', () => {
    const props = createProps();
    const screen = renderDemo(props);

    const shield = screen.getByTestId('onboarding-preview-shield');
    expect(shield.props.accessible).toBe(true);
    expect(shield.props.accessibilityRole).toBe('image');
    expect(shield.props.accessibilityLabel).toBe('Preview of the Start on Home screen');
    // Reachable only when hidden elements are included.
    expect(screen.queryByTestId('vitality-hero-rings')).toBeNull();
  });

  it('walks Home, Track, then Trends and finishes', () => {
    const props = createProps();
    const screen = renderDemo(props);

    expect(screen.getByTestId('onboarding-preview-home', HIDDEN)).toBeTruthy();

    fireEvent.press(screen.getByTestId('onboarding-walkthrough-next'));
    expect(screen.getByTestId('onboarding-preview-track', HIDDEN)).toBeTruthy();
    expect(screen.getByText('Recent activity', HIDDEN)).toBeTruthy();

    fireEvent.press(screen.getByTestId('onboarding-walkthrough-next'));
    expect(screen.getByTestId('onboarding-preview-trends', HIDDEN)).toBeTruthy();

    // Last step swaps Next for the finishing action.
    expect(screen.queryByTestId('onboarding-walkthrough-next')).toBeNull();
    fireEvent.press(screen.getByTestId('onboarding-walkthrough-finish'));
    expect(props.onFinish).toHaveBeenCalled();
  });

  // This app has no clinic directory, so the T-SHOTS Maps/provider step must
  // never come back with a port.
  it('has no provider or Maps step', () => {
    const props = createProps();
    const screen = renderDemo(props);

    for (let step = 0; step < 3; step += 1) {
      if (step > 0) {
        fireEvent.press(screen.getByTestId('onboarding-walkthrough-next'));
      }
      expect(screen.queryByTestId('onboarding-preview-providers', HIDDEN)).toBeNull();
      expect(screen.queryByText(/find a provider/i, HIDDEN)).toBeNull();
    }
  });

  it('keeps the previewed screens non-interactive on every step', () => {
    const props = createProps();
    const screen = renderDemo(props);

    // The previews render real app components, so real buttons DO exist in the
    // tree; the shield is what makes them for-show. Assert the mechanism.
    for (let step = 0; step < 3; step += 1) {
      if (step > 0) {
        fireEvent.press(screen.getByTestId('onboarding-walkthrough-next'));
      }
      expect(screen.getByTestId('onboarding-preview-shield').props.pointerEvents).toBe('none');
    }
  });

  it('disables Back on the first step', () => {
    const props = createProps();
    const screen = renderDemo(props);

    expect(screen.getByTestId('onboarding-walkthrough-back')).toBeDisabled();
  });
});
