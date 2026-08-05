import { fireEvent, render } from '@testing-library/react-native';

import VitalitySuccessScreen from '@/components/vitality/VitalitySuccessScreen';
import {
  buildEmptyEnergyScores,
  getVitalityBand,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';

describe('VitalitySuccessScreen', () => {
  it('opens the report sharing options before exporting', () => {
    const energyScores = buildEmptyEnergyScores();
    const screen = render(
      <VitalitySuccessScreen
        band={getVitalityBand(0)}
        categories={summarizeVitalityCategoryScores(energyScores)}
        energyScores={energyScores}
        onClose={jest.fn()}
        score={0}
      />,
    );

    fireEvent.press(screen.getByTestId('vitality-success-share'));

    expect(screen.getByTestId('vitality-share-consent-modal')).toBeTruthy();
    expect(screen.getByText('Email report')).toBeTruthy();
    expect(screen.getByText('Save image')).toBeTruthy();
    expect(screen.getByText('Save PDF')).toBeTruthy();
  });

  it('shows sexual, mental, and physical scores as progress bars', () => {
    const energyScores = {
      ...buildEmptyEnergyScores(),
      erectionStrength: 8,
      morningErections: 8,
      libido: 9,
      sexualThoughts: 9,
      energyLevels: 8,
      concentrationSharpness: 9,
      moodStability: 8,
      strengthEndurance: 9,
      bodyComposition: 8,
      sleepQuality: 8,
    };
    const categories = summarizeVitalityCategoryScores(energyScores);

    const screen = render(
      <VitalitySuccessScreen
        band={getVitalityBand(84)}
        categories={categories}
        energyScores={energyScores}
        onClose={jest.fn()}
        score={84}
      />,
    );

    expect(screen.getByText('V-Number™')).toBeTruthy();
    expect(screen.getByText('Sexual')).toBeTruthy();
    expect(screen.getByText('Mental')).toBeTruthy();
    expect(screen.getByText('Physical')).toBeTruthy();
    expect(screen.getByTestId('vitality-success-category-sexualVitalityScore-icon')).toBeTruthy();
    expect(
      screen.getByTestId('vitality-success-category-vitality-progress').props
        .accessibilityValue.now,
    ).toBe(84);
    expect(
      screen.getByTestId('vitality-success-category-sexualVitalityScore-progress').props
        .accessibilityValue.now,
    ).toBe(34);
    expect(
      screen.getByTestId('vitality-success-category-mentalVitalityScore-progress').props
        .accessibilityValue.now,
    ).toBe(25);
    expect(
      screen.getByTestId('vitality-success-category-physicalVitalityScore-progress').props
        .accessibilityValue.now,
    ).toBe(25);
  });
});
