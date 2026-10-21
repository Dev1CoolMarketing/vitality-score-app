import React from 'react';

import { LegalPage, type LegalSection } from '@/components/legal/LegalPage';
import {
  LEGAL_DOMAIN,
  LEGAL_LAST_UPDATED_PRIVACY,
  LEGAL_EMAIL_GENERAL,
  LEGAL_EMAIL_PRIVACY,
  LEGAL_PHONE,
  LEGAL_PRIVACY_ADDRESS_LINES,
} from '@/lib/legalContent';
import { TRADEMARK_NAME, VITALITY_WORD_LC } from '@/lib/branding';

const DOMAIN = LEGAL_DOMAIN;
const LAST_UPDATED = LEGAL_LAST_UPDATED_PRIVACY;
const EMAIL_GENERAL = LEGAL_EMAIL_GENERAL;
const EMAIL_PRIVACY = LEGAL_EMAIL_PRIVACY;
const PHONE = LEGAL_PHONE;
const PRIVACY_ADDRESS_LINES = LEGAL_PRIVACY_ADDRESS_LINES;

const joinLines = (...lines: string[]) => lines.join('\n');

const sections: LegalSection[] = [
  {
    title: 'Who we are and what this Policy covers',
    paragraphs: [
      `${DOMAIN} is a consumer app and web experience for finding hormone-care clinics and tracking personal wellness. This Policy explains how we collect, use, disclose, and protect personal information in the ${TRADEMARK_NAME} app, on ${DOMAIN}, and other public-facing channels we control. It does not replace medical advice. This Policy works together with our Terms of Use and our Accessibility statement. If anything here conflicts with those pages, those pages govern to the extent required by law.`,
    ],
  },
  {
    title: 'Scope: Website and marketing vs. clinical care (HIPAA/CMIA)',
    paragraphs: [
      joinLines(
        `App and wellness tracking — Information you provide in the ${TRADEMARK_NAME} app (account details, favorites, and hormone tracking logs) is handled under this Privacy Policy and our Notice at Collection.`,
        '',
        'Website and marketing — Information you submit on our public website is treated as personal information under California law and handled under this Privacy Policy and our Notice at Collection.',
        '',
        'Clinical care — If you become a patient or provide clinical details to a clinic, we will handle that information as medical information under California’s CMIA and, where applicable, as PHI under HIPAA. Your care will be governed by a separate HIPAA Notice of Privacy Practices provided at or before the start of care.',
      ),
    ],
  },
  {
    title: 'Quick Summary and Your Privacy Choices',
    paragraphs: [
      joinLines(
        '• We collect only what we need to operate the app, personalize your experience, and provide requested services. In the app this includes email, a customer profile (nickname, birth year, and username), saved clinics, optional tracking preferences (such as a testosterone goal), and optional hormone/vitality logs.',
        '• If you sign in with Apple or Google, we receive your email address and, if you allow it, your name from that provider. We never receive your Apple or Google password.',
        '• We do not sell personal information for money and we do not share personal information for cross-context behavioral advertising in the app. If that ever changes, we will provide a clear opt-out and update this Policy.',
        '• If you become a patient, your clinical records are handled under HIPAA and CMIA, not under this app policy.',
      ),
    ],
  },
  {
    title: 'Notice at Collection (California)',
    paragraphs: [
      'We provide a Notice at Collection at or before the point of collection that tells you what we collect, why we collect it, whether we sell or share it, and how long we keep it or the criteria used to decide retention.',
      'Categories we collect online and why',
      joinLines(
        'Identifiers and contact details',
        '• What: Name, email, phone.',
        '• Why: Respond to inquiries, schedule visits, communicate about services, prevent fraud, maintain records.',
        '• Source: You.',
        '• Disclosed to: Service providers that help us manage forms, client care, scheduling, email, and SMS.',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: While your account is active and for a reasonable period afterward for legal, security, and support purposes.',
      ),
      joinLines(
        'Account and profile details (app)',
        '• What: Customer profile (nickname, birth year, username), sign-in method, saved clinics, and account status.',
        '• Why: Personalize the app, enable favorites, and support account access.',
        '• Source: You, or Apple or Google when you choose to sign in with them (email address and, if you allow it, your name).',
        '• Disclosed to: Core service providers needed to operate the app (hosting, storage, email).',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: Until you delete your account or request deletion, plus a limited period for legal/security obligations.',
      ),
      joinLines(
        'Consumer health data (app)',
        `• What: Hormone tracking logs (testosterone/estradiol, dosage, form factor), ${VITALITY_WORD_LC} scores, mood notes, sleep, stress, weight, related wellness metrics you choose to enter, and the tracking preferences and goals you set (for example, a total testosterone goal).`,
        '• Why: Provide tracking features, history, and summaries in the app.',
        '• Source: You.',
        '• Disclosed to: Core service providers needed to operate the app (hosting, storage). We do not share health data with advertising partners.',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: Until you delete a log or your account, or as required for security and legal compliance.',
      ),
      joinLines(
        'Preferred clinic location',
        '• What: Preferred clinic location in California.',
        '• Why: Schedule visits, communicate about services.',
        '• Source: You.',
        '• Disclosed to: Service providers that help us manage forms, client care, scheduling, email, and SMS.',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: While your account is active and for a reasonable period afterward for legal, security, and support purposes.',
      ),
      joinLines(
        'Precise geolocation (optional)',
        '• What: Approximate or precise location, only if you grant location permission in the app.',
        '• Why: Show nearby clinics, map results, and local recommendations.',
        '• Source: Your device.',
        '• Disclosed to: Core service providers needed to operate the app (hosting, maps).',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: Not stored as a profile attribute; used transiently to deliver location-based results.',
      ),
      joinLines(
        'Internet or network activity',
        '• What: IP address, device and browser type, pages viewed, events, and general location.',
        '• Why: Security, debugging, analytics, and improving content and features.',
        '• Source: Your browser or app, cookies, pixels, and SDKs.',
        '• Disclosed to: Core service providers needed to operate the app and site (hosting, analytics).',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: Variable and ranging from more than 2 years for analytics to a shorter amount of time for security logs where feasible.',
      ),
      joinLines(
        'Inferences',
        '• What: Interest segments inferred from site visits.',
        '• Why: Show relevant content or ads.',
        '• Source: From analytics or advertising tools.',
        '• Disclosed to: Analytics tools used for product improvement.',
        '• Sold or shared: Not sold or shared for cross-context advertising.',
        '• Retention: Variable and undetermined.',
      ),
      joinLines(
        'Sensitive personal information',
        `We collect sensitive personal information in the app only when you choose to provide it (for example, hormone tracking logs, ${VITALITY_WORD_LC} scores, and optional precise location). We use sensitive personal information only for permitted purposes such as providing the app features you request, security, and compliance. If you would like to limit the use or disclosure of sensitive personal information beyond these permitted purposes, contact us using the methods below.`,
      ),
    ],
  },
  {
    title: 'Cookies, analytics, ads, and tracking technologies',
    paragraphs: [
      'We use cookies and similar tools for site operations, measurement, and security. In the app, we use internal analytics to understand feature usage and improve performance. We do not sell or share personal information for cross-context behavioral advertising in the app, and we avoid sending health data to analytics vendors. If we add advertising or third-party tracking in the future, we will provide an opt-out and update this Policy.',
    ],
  },
  {
    title: 'Do we sell or share personal information?',
    paragraphs: [
      joinLines(
        '• Sell: We do not sell personal information for money.',
        '• Share: We do not share personal information for cross-context behavioral advertising in the app.',
      ),
    ],
  },
  {
    title: 'Your California privacy rights',
    paragraphs: [
      joinLines(
        '• Know and access the categories and specific pieces of personal information we have collected about you.',
        '• Delete personal information, with certain exceptions.',
        '• Correct inaccurate personal information.',
        '• Opt out of sale or sharing of personal information.',
        '• Limit the use and disclosure of sensitive personal information when used for non-exempt purposes.',
        '• Be free from discrimination for exercising these rights.',
      ),
    ],
  },
  {
    title: 'How to exercise your rights',
    paragraphs: [
      joinLines(
        'Submit a request to know, delete, or correct, or to opt out of sale or sharing by:',
        '• Using the Your Privacy Choices link in the app.',
        `• Emailing ${EMAIL_GENERAL}.`,
        `• Calling ${PHONE} or dialing 711 for Telecommunications Relay Service.`,
        `• Writing to: ${PRIVACY_ADDRESS_LINES.join(', ')}`,
        '',
        'We will verify your request and respond within the timelines required by law. You may use an authorized agent to make a request on your behalf if they provide proof of authorization and we can verify your identity. We do not use dark patterns to subvert your choices. Contact options and relay access align with our Accessibility commitments.',
      ),
    ],
  },
  {
    title: 'Children and teens',
    paragraphs: [
      'Our website is directed to and intended for adults. We do not knowingly collect personal information from children under 13. For minors ages 13 to 16, we do not sell or share personal information without an affirmative opt-in. Parents or guardians must provide consent for children under 13.',
    ],
  },
  {
    title: 'Data security',
    paragraphs: [
      'We use commercially reasonable safeguards designed to protect information you submit online. No method of transmission or storage is perfectly secure. If you choose to communicate by regular email or SMS, you are hereby notified and you acknowledge that there are privacy and security risks because these channels may be unencrypted and subject to interception in transit. To the extent permitted by law, we are not responsible for unauthorized access solely due to transmission over networks we do not control, provided we have not acted negligently or in violation of applicable law. This acknowledgment does not waive any rights you may have under applicable law, nor our obligation to use reasonable safeguards and to secure information in our possession. We can offer more secure options, and you can opt out of marketing messages at any time.',
    ],
  },
  {
    title: 'Data minimization and retention',
    paragraphs: [
      joinLines(
        'We collect and keep only what we need for the purposes disclosed, and we retain personal information only for as long as is reasonably necessary and proportionate for those purposes, for security, or as required by law. App health logs and profiles are retained until you delete a log or close your account, subject to legal and security retention requirements.',
        'We build long-term relationships with our patients and clients, and our typical retention aligns with the duration of your relationship with us—often many years—plus a reasonable period afterward to support scheduling, care coordination, service delivery, recordkeeping, accounting, legal compliance, fraud prevention, and safety. We delete or de-identify information when retention is no longer needed for these purposes. We also keep suppression records (for example, “do-not-contact” flags) as needed to honor your opt-out choices.',
        '',
        'If you become a patient, clinical records are retained under California law and professional standards—for example, at least seven years after your last date of service, and longer where other laws require, such as certain Medi-Cal records.',
        '',
        'For alignment across our site, this section works together with the retention and plain-language disclosures referenced in our Terms of Use and Accessibility pages.',
      ),
    ],
  },
  {
    title: 'Accessibility of this Privacy Policy',
    paragraphs: [
      `We write privacy materials in plain language and make them reasonably accessible online. We will provide this Policy or our notices in an alternative format on request. Please contact ${EMAIL_PRIVACY} or call ${PHONE}, or dial 711 for relay. We are working toward WCAG 2.2 Level AA conformance for public web content.`,
    ],
  },
  {
    title: 'Generative AI and automated decision-making',
    paragraphs: [
      'If we use generative AI to help draft clinical communications, we will provide any notice required by California law and give you a clear path to reach a human. A licensed provider reviews or supervises clinical communications. We do not use automated decision-making to deny access to services or to make decisions that produce legal or similarly significant effects about you.',
    ],
  },
  {
    title: 'Third-party tools and links',
    paragraphs: [
      'We use trusted vendors for hosting, security, analytics, scheduling, email, texting, and similar functions. We are not responsible for third-party websites or apps, including how they handle privacy. Your use of those services is subject to their policies.',
      'Sign in with Apple and Sign in with Google are optional. If you use one, that provider confirms your identity and shares your email address (Apple may give us a private relay address instead) and, if you allow it, your name. We use these only to create and secure your account. Signing out of the app also clears your Google sign-in on that device. Apple’s and Google’s own privacy policies govern what they collect.',
    ],
  },
  {
    title: 'Your communications choices',
    paragraphs: [
      'If you give us your phone number or email, you agree that we may contact you about scheduling, care coordination, promotional offers, or services. You can opt out of marketing emails or texts at any time. Messaging channels and forms are not monitored around the clock. Do not use them for emergencies.',
    ],
  },
  {
    title: 'Financial incentives',
    paragraphs: [
      'If we offer a membership, referral program, or other financial incentive or price or service difference that involves personal information, we will provide a Notice of Financial Incentive describing the material terms, how to opt in, how to withdraw, and how the value of your data relates to the incentive.',
    ],
  },
  {
    title: 'California “Do Not Track” disclosure and GPC',
    paragraphs: [
      joinLines(
        'California law requires us to say how we respond to Do Not Track signals. Industry standards for DNT are not uniform, so we currently do not respond to DNT signals.',
        '',
        'We do honor recognized opt-out preference signals like the Global Privacy Control as a valid, frictionless opt-out of sale or sharing.',
      ),
    ],
  },
  {
    title: 'What you should not send through public forms',
    paragraphs: [
      'Please do not upload or include medical details, insurance numbers, Social Security numbers, photos, or other sensitive information in general website forms or chat. If you are an existing patient, use the patient portal or call our office for clinical questions.',
    ],
  },
  {
    title: 'Required notices we link from the website',
    paragraphs: [
      'We display legally required notices on this website, including education disclosures for clinicians, the Notice to Consumers about Medical Board oversight, and the Open Payments notice.',
    ],
  },
  {
    title: 'Changes to this Privacy Policy',
    paragraphs: [
      'We may update this Policy to reflect changes in our practices or the law. When we make material changes we will update the “Last updated” date/year and post the revised Policy on this page.',
    ],
  },
  {
    title: 'Contact us',
    paragraphs: [
      joinLines(
        `Website: ${DOMAIN}`,
        '',
        `Email: ${EMAIL_GENERAL}`,
        '',
        `Phone: ${PHONE} or dial 711 for Telecommunications Relay Service`,
        '',
        `Mail: ${PRIVACY_ADDRESS_LINES.join(', ')}`,
      ),
      'This Privacy Policy is provided for general informational purposes and reflects our current practices and legal understanding as of the date above. It is not a warranty or contract. We will continue to meet our legal obligations regardless of how often this page is updated.',
    ],
  },
];

export default function PrivacyPolicyScreen() {
  return <LegalPage title={`Privacy Policy — ${DOMAIN}`} lastUpdated={LAST_UPDATED} sections={sections} />;
}
