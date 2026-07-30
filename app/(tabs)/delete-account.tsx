import React from 'react';

import { LegalPage, type LegalSection } from '@/components/legal/LegalPage';
import {
  LEGAL_DOMAIN,
  LEGAL_EMAIL_PRIVACY,
  LEGAL_PRIVACY_ADDRESS_LINES,
} from '@/lib/legalContent';
import { TRADEMARK_NAME, VITALITY_WORD_LC } from '@/lib/branding';

const LAST_UPDATED = 'May 26, 2026';

const joinLines = (...lines: string[]) => lines.join('\n');

const sections: LegalSection[] = [
  {
    title: 'Delete Your Account',
    paragraphs: [
      `You can request that your ${TRADEMARK_NAME} account and all associated personal data be deleted at any time. ${LEGAL_DOMAIN} offers two ways to do this: directly inside the app, or by contacting our privacy team if you no longer have access to your account.`,
    ],
  },
  {
    title: 'Delete From Inside the App (Recommended)',
    paragraphs: [
      joinLines(
        `1. Open the ${TRADEMARK_NAME} app and sign in.`,
        '2. Go to the More tab (or open the Account screen).',
        '3. Tap "Delete account".',
        '4. Confirm the destructive action in the alert.',
        '',
        'Your session is signed out as soon as the request completes and the email address on the account can no longer be used to sign in.',
      ),
    ],
  },
  {
    title: 'Request Deletion by Email',
    paragraphs: [
      joinLines(
        'If you cannot sign in (for example, you lost access to your email or device), email our privacy team and we will verify your identity and process the deletion.',
        '',
        `• Email: ${LEGAL_EMAIL_PRIVACY}`,
        `• Subject line: "Delete my ${TRADEMARK_NAME} account"`,
        '• Include: the email address registered to the account, and any additional details that help us verify ownership (for example, the approximate date you created the account).',
        '',
        'We respond to verified deletion requests within 30 days. We will not ask for your password.',
      ),
    ],
  },
  {
    title: 'What Gets Deleted',
    paragraphs: [
      joinLines(
        'When you delete your account, the following are permanently removed from our systems:',
        '',
        '• Your profile information (name, preferred name, generated username, birth year, avatar).',
        `• All hormone and ${VITALITY_WORD_LC} logs you have recorded.`,
        '• Your favorite providers / saved stores.',
        '• Reviews and ratings you posted.',
        '• Push notification registrations for your devices.',
        '• Saved notifications and in-app messages.',
        '• All active sign-in sessions and refresh tokens.',
        '• Your authentication record with our identity provider (Supabase). After deletion, the same email cannot be used to sign back in to the deleted account.',
      ),
    ],
  },
  {
    title: 'What We Retain and Why',
    paragraphs: [
      joinLines(
        'To meet legal, security, and fraud-prevention obligations, we retain a minimal record that an account existed and was deleted. This record does not contain your name, email, profile, or health data.',
        '',
        '• An anonymized account stub with the deletion timestamp and a one-way SHA-256 hash of your original email address. The hash lets us confirm a deletion was requested for a specific email if you later ask us to verify, but it cannot be reversed to recover the email.',
        '• An audit log entry recording the deletion action, retained for up to 730 days in line with our retention policy.',
        '• Anonymous, aggregated analytics that contain no identifiers tying activity back to you.',
        '',
        'If you would prefer that we destroy even the anonymized stub (for example, under a verified CCPA or GDPR right-to-erasure request), include that request in your email and we will process it after verification, subject to any applicable legal-hold requirements.',
      ),
    ],
  },
  {
    title: 'Legal Holds',
    paragraphs: [
      'In rare cases (active legal matter, regulatory request, or fraud investigation involving your account), an account may be placed on a legal hold. During an active legal hold, deletion is paused until the hold is released. If your in-app deletion attempt is blocked for this reason, the app will explain it and our privacy team will follow up with next steps.',
    ],
  },
  {
    title: 'After Deletion',
    paragraphs: [
      joinLines(
        '• You are signed out of all devices.',
        '• The email associated with the deleted account cannot be used to sign back in.',
        '• You may create a new account in the future with the same email address; it will be treated as a brand-new account with no connection to the deleted one.',
        '• Exported data you previously downloaded via the in-app "Export Data" tool is yours to keep — we cannot retrieve or restore it for you after deletion.',
      ),
    ],
  },
  {
    title: 'Questions',
    paragraphs: [
      joinLines(
        `If you have questions about this process, contact our privacy team at ${LEGAL_EMAIL_PRIVACY} or by mail:`,
        '',
        ...LEGAL_PRIVACY_ADDRESS_LINES,
      ),
    ],
  },
];

export default function DeleteAccountScreen() {
  return (
    <LegalPage
      title="Delete Your Account"
      lastUpdated={LAST_UPDATED}
      intro={`How to permanently delete your ${TRADEMARK_NAME} account and the data associated with it.`}
      sections={sections}
    />
  );
}
