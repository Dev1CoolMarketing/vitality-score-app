import { TRADEMARK_NAME } from '@/lib/branding';

export type LegalLink = {
  label: string;
  route?: string;
  externalUrl?: string;
  description?: string;
};

export const LEGAL_LINKS: LegalLink[] = [
  {
    label: 'Medical Disclaimer & Sources',
    route: '/medical-disclaimer',
    description: 'Educational use, consult a doctor, and links to all medical sources.',
  },
  {
    label: 'Privacy Policy',
    route: '/privacy-policy',
    description: 'How we collect, use, and protect personal information.',
  },
  {
    label: 'Your Privacy Choices',
    route: '/privacy-choices',
    description: 'California privacy rights and how to exercise them.',
  },
  {
    label: 'Terms and Services',
    route: '/terms-and-services',
    description: 'Terms, conditions, and data use disclosures.',
  },
  {
    label: 'Accessibility',
    route: '/accessibility',
    description: 'Our accessibility commitment and contact options.',
  },
  {
    label: 'Request Account Deletion',
    route: '/delete-account',
    description: 'Request that your account and associated data be deleted.',
  },
];

export const LEGAL_COPYRIGHT = `Copyright © 2025 ${TRADEMARK_NAME}™. All rights reserved.`;
