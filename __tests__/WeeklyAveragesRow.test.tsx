import { render } from '@testing-library/react-native';

import WeeklyAveragesRow from '@/components/tracking/WeeklyAveragesRow';
import { buildWeeklyAverageCards, type WeeklyAverageCard } from '@/lib/trackingOverview';

const cards: WeeklyAverageCard[] = [
  {
    key: 'testosterone',
    label: 'Testosterone\nng/dL',
    value: 720,
    valueLabel: '720',
    delta: 15,
  },
  {
    key: 'estradiol',
    label: 'Estradiol\npg/mL',
    value: 34,
    valueLabel: '34',
    delta: -1.5,
  },
  {
    key: 'mood',
    label: 'Mood',
    value: 7.4,
    valueLabel: '7.4',
    delta: 0,
  },
];

describe('WeeklyAveragesRow', () => {
  it('renders the default three cards with equal-width layout and two-line labels', () => {
    const { getByTestId, getByText } = render(<WeeklyAveragesRow cards={cards} />);

    expect(getByTestId('weekly-average-card-testosterone')).toHaveStyle({ flex: 1 });
    expect(getByTestId('weekly-average-card-estradiol')).toHaveStyle({ flex: 1 });
    expect(getByTestId('weekly-average-card-mood')).toHaveStyle({ flex: 1 });
    expect(getByText('Testosterone\nng/dL').props.numberOfLines).toBe(2);
    expect(getByText('Estradiol\npg/mL').props.numberOfLines).toBe(2);
  });

  it('shows only an em dash for missing values and hides the empty trend row', () => {
    const sparseCards: WeeklyAverageCard[] = [
      {
        key: 'testosterone',
        label: 'Testosterone\nng/dL',
        value: null,
        valueLabel: '—',
        delta: null,
      },
      cards[1],
      cards[2],
    ];

    const { getByLabelText, queryByTestId, queryByText } = render(
      <WeeklyAveragesRow cards={sparseCards} />,
    );

    expect(getByLabelText('Testosterone\nng/dL, —.')).toBeTruthy();
    expect(queryByText('— ng/dL')).toBeNull();
    expect(queryByTestId('weekly-average-card-meta-testosterone')).toBeNull();
  });

  it('builds missing weekly values without appending unit labels', () => {
    const cardsWithoutReadings = buildWeeklyAverageCards([]);

    expect(cardsWithoutReadings.map((card) => card.valueLabel)).toEqual(['—', '—', '—']);
    expect(cardsWithoutReadings.every((card) => card.delta === null)).toBe(true);
  });
});
