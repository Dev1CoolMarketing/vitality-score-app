import React from 'react';

import { LegalPage, type LegalSection } from '@/components/legal/LegalPage';
import {
  LEGAL_DOMAIN,
  LEGAL_EMAIL_GENERAL,
  LEGAL_EMAIL_PRIVACY,
  LEGAL_PHONE,
  LEGAL_PRIVACY_ADDRESS_LINES,
  LEGAL_LAST_UPDATED_PRIVACY,
} from '@/lib/legalContent';

const DOMAIN = LEGAL_DOMAIN;
const EMAIL_GENERAL = LEGAL_EMAIL_GENERAL;
const EMAIL_PRIVACY = LEGAL_EMAIL_PRIVACY;
const PHONE = LEGAL_PHONE;
const PRIVACY_ADDRESS_LINES = LEGAL_PRIVACY_ADDRESS_LINES;
const LAST_UPDATED = LEGAL_LAST_UPDATED_PRIVACY;

const joinLines = (...lines: string[]) => lines.join('\n');

const sections: LegalSection[] = [
  {
    title: 'Your privacy choices (California)',
    paragraphs: [
      joinLines(
        'California law gives you choices about how we collect and use personal information, including sensitive personal information and consumer health data.',
        'We do not sell personal information for money and we do not share personal information for cross-context behavioral advertising in the app.',
      ),
    ],
  },
  {
    title: 'Your rights',
    paragraphs: [
      joinLines(
        'You can request to:',
        '• Know and access the categories and specific pieces of personal information we have collected about you.',
        '• Delete personal information, with certain exceptions.',
        '• Correct inaccurate personal information.',
        '• Limit the use and disclosure of sensitive personal information to permitted purposes.',
        '• Be free from discrimination for exercising these rights.',
      ),
    ],
  },
  {
    title: 'How to exercise your rights',
    paragraphs: [
      joinLines(
        'Submit a request by:',
        `• Emailing ${EMAIL_PRIVACY} or ${EMAIL_GENERAL}.`,
        `• Calling ${PHONE} or dialing 711 for Telecommunications Relay Service.`,
        `• Writing to: ${PRIVACY_ADDRESS_LINES.join(', ')}.`,
        '',
        'If you are signed in to the app, you may also delete your account in the Profile section. Deleting your account removes your profile and associated app data, subject to legal and security retention requirements.',
      ),
    ],
  },
  {
    title: 'Authorized agents',
    paragraphs: [
      'You may use an authorized agent to submit a request on your behalf. We will require proof of authorization and may verify your identity directly before completing the request.',
    ],
  },
  {
    title: 'Questions',
    paragraphs: [
      joinLines(
        `Website: ${DOMAIN}`,
        `Privacy email: ${EMAIL_PRIVACY}`,
        `General email: ${EMAIL_GENERAL}`,
        `Phone: ${PHONE}`,
      ),
    ],
  },
];

export default function PrivacyChoicesScreen() {
  return <LegalPage title={`Your Privacy Choices — ${DOMAIN}`} lastUpdated={LAST_UPDATED} sections={sections} />;
}
