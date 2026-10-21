import { fireEvent, render } from '@testing-library/react-native';

import OnboardingPreferencesModal from '@/components/vitality/OnboardingPreferencesModal';

const createProps = () => ({
  initialPreferences: null,
  onSave: jest.fn(),
  onSkip: jest.fn(),
  visible: true,
});

describe('OnboardingPreferencesModal', () => {
  it('only asks for a testosterone goal once testosterone is tracked, defaulting to 800', () => {
    const props = createProps();
    const screen = render(<OnboardingPreferencesModal {...props} />);

    expect(screen.queryByTestId('onboarding-preference-testosterone-goal')).toBeNull();

    fireEvent.press(screen.getByTestId('onboarding-preference-includeTestosterone'));

    expect(
      screen.getByTestId('onboarding-preference-testosterone-goal').props.value,
    ).toBe('800');
  });

  it('saves the selected preferences with the goal when testosterone is tracked', () => {
    const props = createProps();
    const screen = render(<OnboardingPreferencesModal {...props} />);

    fireEvent.press(screen.getByTestId('onboarding-preference-includeSleep'));
    fireEvent.press(screen.getByTestId('onboarding-preference-includeTestosterone'));
    fireEvent.press(screen.getByTestId('onboarding-preferences-save'));

    expect(props.onSave).toHaveBeenCalledWith({
      includeTestosterone: true,
      includeExercise: false,
      includeSleep: true,
      includeStress: false,
      includeWeight: false,
      testosteroneGoalNgDl: 800,
    });
  });

  it('leaves the goal out when testosterone is not tracked, so a saved one is kept', () => {
    const props = createProps();
    const screen = render(<OnboardingPreferencesModal {...props} />);

    fireEvent.press(screen.getByTestId('onboarding-preference-includeExercise'));
    fireEvent.press(screen.getByTestId('onboarding-preferences-save'));

    expect(props.onSave).toHaveBeenCalledWith({
      includeTestosterone: false,
      includeExercise: true,
      includeSleep: false,
      includeStress: false,
      includeWeight: false,
    });
  });

  it('keeps an existing goal instead of overwriting it with the default', () => {
    const props = createProps();
    const screen = render(
      <OnboardingPreferencesModal
        {...props}
        initialPreferences={{ includeTestosterone: true, testosteroneGoalNgDl: 650 }}
      />,
    );

    expect(
      screen.getByTestId('onboarding-preference-testosterone-goal').props.value,
    ).toBe('650');

    fireEvent.press(screen.getByTestId('onboarding-preferences-save'));
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ includeTestosterone: true, testosteroneGoalNgDl: 650 }),
    );
  });

  it('blocks saving an out-of-range goal', () => {
    const props = createProps();
    const screen = render(<OnboardingPreferencesModal {...props} />);

    fireEvent.press(screen.getByTestId('onboarding-preference-includeTestosterone'));
    fireEvent.changeText(
      screen.getByTestId('onboarding-preference-testosterone-goal'),
      '5000',
    );
    fireEvent.press(screen.getByTestId('onboarding-preferences-save'));

    expect(props.onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a goal between 1 and 2000 ng/dL.')).toBeTruthy();
  });

  it('can be skipped without saving', () => {
    const props = createProps();
    const screen = render(<OnboardingPreferencesModal {...props} />);

    fireEvent.press(screen.getByTestId('onboarding-preferences-skip'));

    expect(props.onSkip).toHaveBeenCalled();
    expect(props.onSave).not.toHaveBeenCalled();
  });
});
