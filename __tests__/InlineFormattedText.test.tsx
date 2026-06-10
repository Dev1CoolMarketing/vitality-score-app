import { render } from '@testing-library/react-native';

import InlineFormattedText from '@/components/vitality/InlineFormattedText';
import { vitalityMetricCopy } from '@/components/vitality/copy';

describe('InlineFormattedText', () => {
  it('renders bold segments from vitality callout copy', () => {
    const morningParagraph =
      vitalityMetricCopy.morningErections.supplementalSections?.[0]
        .paragraphs?.[0];
    const bodyCompositionBullet =
      vitalityMetricCopy.bodyComposition.supplementalSections?.[0].bullets?.[0];

    expect(morningParagraph).toContain(
      '**nocturnal penile tumescence (NPT)**',
    );
    expect(bodyCompositionBullet).toContain(
      '**Actively suppresses testosterone**',
    );

    const { getByText } = render(
      <>
        <InlineFormattedText
          boldStyle={{ fontWeight: '700' }}
          style={{ color: '#0F172A' }}
          text={morningParagraph ?? ''}
        />
        <InlineFormattedText
          boldStyle={{ fontWeight: '700' }}
          style={{ color: '#0F172A' }}
          text={bodyCompositionBullet ?? ''}
        />
      </>,
    );

    expect(
      getByText('nocturnal penile tumescence (NPT)'),
    ).toHaveStyle({ fontWeight: '700' });
    expect(getByText('Actively suppresses testosterone')).toHaveStyle({
      fontWeight: '700',
    });
  });
});
