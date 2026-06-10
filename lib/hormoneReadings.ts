// Client-side mapping for the additive hormone-reading metadata used by Tracking Overview.
// Existing hormone logs still store testosterone/estradiol on the same log record; the
// hormone selector here determines which value/unit/test-type metadata fields are populated.

export type HormoneReadingKey = 'estradiol' | 'testosterone';

export type HormoneTestType =
  | 'Bioavailable'
  | 'Free'
  | 'Sensitive'
  | 'Standard'
  | 'Total';

export type HormoneUnit = 'ng/dL' | 'pg/mL';

export type HormoneReferenceSuggestion = {
  high: number;
  low: number;
  sourceLabel: string;
  unit: HormoneUnit;
};

type HormoneDefinition = {
  defaultTestType: HormoneTestType;
  defaultUnit: HormoneUnit;
  label: string;
  testTypes: HormoneTestType[];
  unitsByTestType: Record<HormoneTestType, HormoneUnit[]>;
};

export const hormoneDefinitions: Record<HormoneReadingKey, HormoneDefinition> = {
  testosterone: {
    label: 'Testosterone',
    defaultTestType: 'Total',
    defaultUnit: 'ng/dL',
    testTypes: ['Total', 'Free', 'Bioavailable'],
    unitsByTestType: {
      Total: ['ng/dL'],
      Free: ['pg/mL'],
      Bioavailable: ['ng/dL'],
      Sensitive: ['ng/dL'],
      Standard: ['ng/dL'],
    },
  },
  estradiol: {
    label: 'Estradiol',
    defaultTestType: 'Sensitive',
    defaultUnit: 'pg/mL',
    testTypes: ['Sensitive', 'Standard'],
    unitsByTestType: {
      Sensitive: ['pg/mL'],
      Standard: ['pg/mL'],
      Total: ['pg/mL'],
      Free: ['pg/mL'],
      Bioavailable: ['pg/mL'],
    },
  },
};

export const getUnitsForHormoneTestType = (
  hormone: HormoneReadingKey,
  testType: HormoneTestType,
) => hormoneDefinitions[hormone].unitsByTestType[testType];

export const getReferenceSuggestion = ({
  age,
  hormone,
  testType,
}: {
  age?: number | null;
  hormone: HormoneReadingKey;
  testType: HormoneTestType;
}): HormoneReferenceSuggestion | null => {
  if (hormone === 'estradiol') {
    return {
      low: 10,
      high: 40,
      unit: 'pg/mL',
      sourceLabel: 'Suggested from Mayo adult male estradiol reference interval',
    };
  }

  if (testType === 'Total') {
    return {
      low: 240,
      high: 950,
      unit: 'ng/dL',
      sourceLabel: 'Suggested from Mayo adult male total testosterone reference interval',
    };
  }

  if (testType === 'Free') {
    return {
      low: age && age >= 70 ? 30 : 35,
      high: age && age >= 70 ? 135 : 155,
      unit: 'pg/mL',
      sourceLabel: 'Suggested from Mayo adult male free testosterone reference interval',
    };
  }

  if (testType === 'Bioavailable') {
    if (age !== null && age !== undefined) {
      if (age < 30) {
        return {
          low: 83,
          high: 257,
          unit: 'ng/dL',
          sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
        };
      }
      if (age < 40) {
        return {
          low: 72,
          high: 235,
          unit: 'ng/dL',
          sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
        };
      }
      if (age < 50) {
        return {
          low: 61,
          high: 213,
          unit: 'ng/dL',
          sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
        };
      }
      if (age < 60) {
        return {
          low: 50,
          high: 190,
          unit: 'ng/dL',
          sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
        };
      }
      return {
        low: 40,
        high: 168,
        unit: 'ng/dL',
        sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
      };
    }

    return {
      low: 72,
      high: 235,
      unit: 'ng/dL',
      sourceLabel: 'Suggested from Mayo adult male bioavailable testosterone reference interval',
    };
  }

  return null;
};
