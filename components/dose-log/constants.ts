import type { HormoneFormFactor } from '@/lib/api/hormoneLogs';

export const formFactors: HormoneFormFactor[] = [
  'injection',
  'gel',
  'cream',
  'oral',
  'patch',
  'pellet',
  'nasal',
  'other',
];

export const formFactorLabels: Record<HormoneFormFactor, string> = {
  injection: 'Injection',
  gel: 'Gel',
  cream: 'Cream',
  oral: 'Oral',
  patch: 'Patch',
  pellet: 'Pellet',
  nasal: 'Nasal',
  other: 'Other',
};

export const formFactorUnitLabels: Record<HormoneFormFactor, string> = {
  injection: 'mL',
  gel: 'mg',
  cream: 'mg',
  oral: 'mg',
  patch: 'mg',
  pellet: 'mg',
  nasal: 'mg',
  other: 'mg',
};
