import { render } from '@testing-library/react-native';

import VitalityShareCard from '@/components/vitality/VitalityShareCard';
import {
  buildEmptyEnergyScores,
  getVitalityBand,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';

const fullScores = {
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

describe('VitalityShareCard', () => {
  it('renders all 10 question labels grouped by the three categories', () => {
    const screen = render(
      <VitalityShareCard
        band={getVitalityBand(84)}
        categories={summarizeVitalityCategoryScores(fullScores)}
        energyScores={fullScores}
        score={84}
      />,
    );

    // Category section headings (from lib/vitality category config)
    expect(screen.getByText('Sexual Vitality')).toBeTruthy();
    expect(screen.getByText('Mental Vitality')).toBeTruthy();
    expect(screen.getByText('Physical Vitality')).toBeTruthy();

    // All 10 metric labels (flattened from energyLabelMap)
    [
      'Erection Strength',
      'Morning Erections',
      'Libido / Sex Drive',
      'Spontaneous Sexual Thoughts',
      'Mental Energy and Motivation',
      'Mood',
      'Strength and Endurance',
      'Concentration and Mental Sharpness',
      'Body Composition',
      'Sleep Quality',
    ].forEach((label) => {
      expect(screen.getByText(label)).toBeTruthy();
    });
  });

  it('shows the overall score and the descriptor for a given answer', () => {
    const screen = render(
      <VitalityShareCard
        band={getVitalityBand(84)}
        categories={summarizeVitalityCategoryScores(fullScores)}
        energyScores={fullScores}
        score={84}
      />,
    );

    // Overall score pill
    expect(screen.getByText('84/100')).toBeTruthy();

    // Metric value pills render answered ratings (erectionStrength === 8)
    expect(screen.getAllByText('8/10').length).toBeGreaterThan(0);
  });

  it('renders an em dash for unanswered metrics', () => {
    const partialScores = {
      ...buildEmptyEnergyScores(),
      erectionStrength: 7,
    };

    const screen = render(
      <VitalityShareCard
        band={null}
        categories={summarizeVitalityCategoryScores(partialScores)}
        energyScores={partialScores}
        score={null}
      />,
    );

    // Unanswered rows and the empty overall score render the placeholder.
    expect(screen.getAllByText('—/10').length).toBeGreaterThan(0);
    expect(screen.getByText('—/100')).toBeTruthy();
  });
});
