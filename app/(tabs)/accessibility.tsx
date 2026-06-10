import React from 'react';

import { LegalPage, type LegalSection } from '@/components/legal/LegalPage';
import {
  LEGAL_DOMAIN,
  LEGAL_LAST_UPDATED_ACCESSIBILITY,
  LEGAL_EMAIL_ACCESSIBILITY,
  LEGAL_PHONE,
  LEGAL_MAIL_RECIPIENT,
  LEGAL_ADDRESS_LINES,
} from '@/lib/legalContent';

const DOMAIN = LEGAL_DOMAIN;
const LAST_UPDATED = LEGAL_LAST_UPDATED_ACCESSIBILITY;
const EMAIL_ACCESSIBILITY = LEGAL_EMAIL_ACCESSIBILITY;
const PHONE = LEGAL_PHONE;
const MAIL_RECIPIENT = LEGAL_MAIL_RECIPIENT;
const ADDRESS_LINES = LEGAL_ADDRESS_LINES;

const joinLines = (...lines: string[]) => lines.join('\n');

const sections: LegalSection[] = [
  {
    title: 'Accessibility Statement',
    paragraphs: [
      `${DOMAIN} is committed to digital accessibility so every patient and visitor can learn about, schedule, and receive our Medical Aesthetics, Anti-Aging and Longevity Solutions, Fertility Support, Functional Restoration, Hair Restoration, Men’s Health, Non-surgical Pain Relief Procedures, Sexual Wellness, and Youth Preservation services in California on an equal basis. We do not discriminate on the basis of disability. We provide effective communication and reasonable modifications as required by law.`,
    ],
  },
  {
    title: 'Our Accessibility Standard and Scope',
    paragraphs: [
      joinLines(
        '• Primary web standard. We design, build, and test to the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA across our public website and patient-facing experiences to support users with visual, hearing, mobility, and cognitive disabilities.',
        '• Effective communication duty under the ADA. As a health care provider open to the public, we furnish appropriate auxiliary aids and services where needed to ensure effective communication with people with disabilities. Examples include qualified ASL interpreters, video remote interpreting, real-time captions, accessible documents, and relay services.',
        '• Service animals and in-clinic access. Our clinics permit service animals in all public areas and provide reasonable modifications to policies and procedures as required by ADA Title III.',
        '• California civil rights protections. In California, access obligations are reinforced by the Unruh Civil Rights Act and the California Disabled Persons Act, which prohibit disability discrimination in places of public accommodation, including medical facilities.',
        '• Privacy notices in accessible formats. California’s CPRA regulations require online notices and policies to be reasonably accessible to consumers with disabilities. We follow these requirements for our privacy materials.',
        '• If federal funds are involved. Where a clinic or program receives U.S. Department of Health and Human Services funding, the updated Section 504 rule requires WCAG 2.1 Level A and AA conformance for public-facing websites and mobile apps on set timelines. We will meet those obligations while continuing to provide effective communication during remediation.',
        '• Telehealth access. We make telehealth accessible and ensure platforms and workflows are usable by people with disabilities and for callers using relay services.',
      ),
    ],
  },
  {
    title: 'How to Get Help or Report a Barrier',
    paragraphs: [
      joinLines(
        'If you encounter a barrier or need an accommodation, please contact us and include the page or service, the assistive technology you use, and your preferred format. We aim to acknowledge accessibility reports within five business days and to resolve or provide an equally effective alternative as quickly as possible.',
        '',
        `• Email: ${EMAIL_ACCESSIBILITY}`,
        `• Phone: ${PHONE} or dial 711 for Telecommunications Relay Service.`,
        `• Mail: ${MAIL_RECIPIENT}`,
        ...ADDRESS_LINES,
        '',
        'In a medical emergency, call 911 or visit the nearest emergency department.',
      ),
    ],
  },
  {
    title: 'Active Measures We Take',
    paragraphs: [
      joinLines(
        'We maintain an accessibility program that is practical to run on a modern website and strong enough to withstand legal scrutiny. The measures below are either already in place or scheduled as part of our continuous improvement program.',
        '',
        '1. Governance and Accountability',
        '• Assign an Accessibility Coordinator to oversee policy, training, vendor management, and issue resolution.',
        '• Maintain an accessibility roadmap and a documented bug-triage process with severity levels, remediation targets, and verification steps.',
        '• Require accessibility commitments from vendors for plugins, widgets, scheduling tools, and telehealth platforms, and test critical user flows in-house.',
        '',
        '2. Design and Code Standards',
        '• Use semantic HTML, landmark regions, and proper heading order. Apply WAI-ARIA only where needed.',
        '• Ensure keyboard access for all content and controls with visible focus indicators. Avoid keyboard traps.',
        '• Meet color contrast at 4.5:1 for normal text and 3:1 for large text, and target higher contrast where feasible.',
        '• Size and space interactive targets to meet WCAG 2.2 Target Size (Minimum).',
        '• Avoid conveying information by color alone and provide text or pattern indicators as needed.',
        '',
        '3. Images, Media, and Documents',
        '• Provide alt text for meaningful images and avoid text in images where possible.',
        '• Offer captions for prerecorded videos and live captions for live streams and webinars. Provide transcripts for audio-only media.',
        '• When older PDFs are posted, include a concise HTML summary and provide an accessible version on request if full remediation is not immediately feasible.',
        '',
        '4. Forms, Scheduling, and Feedback',
        '• Use explicit labels, programmatic error identification, and clear instructions. Forms are operable with a keyboard alone and support common screen readers.',
        '• Do not impose arbitrary time limits to complete forms. If a time limit is unavoidable, provide extensions or disable the timeout.',
        '',
        '5. Dynamic Content and Interactions',
        '• Keep dialogs, pop-ups, and banners focus-managed, labeled, and dismissible from the keyboard. Avoid disruptive auto-show modals that block navigation.',
        '• Ensure carousels and sliders are pauseable, keyboard accessible, and announced to assistive technologies.',
        '',
        '6. Telehealth and Communications',
        '• Provide auxiliary aids at no charge when needed for telehealth, including interpreters and real-time captions. Platforms must support screen readers, keyboard navigation, and scalable text.',
        '• Support TRS callers through 711 on all published phone lines.',
        '',
        '7. Content and Policy Pages',
        '• Write in plain language with consistent navigation and headings.',
        '• Publish privacy and consumer notices in an accessible format and provide an alternative format on request.',
        '',
        '8. Testing and Continuous Improvement',
        '• Run regular audits that combine automated scanning and manual testing with assistive technologies such as NVDA, JAWS, and VoiceOver, and on current versions of Chrome, Edge, Safari, and Firefox. Track results and remediation in a recurring cycle.',
        '• Invite and prioritize user feedback from people with disabilities through our contact channels and incorporate those insights into fixes.',
      ),
    ],
  },
  {
    title: 'What Is Covered and Known Limitations',
    paragraphs: [
      joinLines(
        `• This statement covers ${DOMAIN} and patient-facing content that we control. It does not cover third-party platforms or content we do not manage, such as external scheduling widgets, maps, or payment services. We ask vendors to meet accessibility obligations and we provide an equally effective alternative when direct conformance is not possible.`,
        '• Legacy content. Some older posts and documents may not yet meet our current standard. We are updating high-traffic items first and will provide accessible alternatives on request.',
      ),
    ],
  },
  {
    title: 'Your Rights',
    paragraphs: [
      joinLines(
        '• Under ADA Title III, public accommodations must provide effective communication and reasonable modifications where necessary for equal access.',
        '• In California, the Unruh Civil Rights Act and the Disabled Persons Act prohibit disability discrimination in businesses and medical facilities.',
        '• If a clinic or program receives HHS funds, the Section 504 rule requires conformance of public-facing web and mobile content to WCAG 2.1 Level A and AA within the specified compliance windows, and providers must continue meeting effective communication duties during any remediation.',
        '• California CPRA regulations require privacy notices to be reasonably accessible to consumers with disabilities online.',
      ),
    ],
  },
  {
    title: 'Feedback, Complaints, and Non-Retaliation',
    paragraphs: [
      'We welcome accessibility feedback and take it seriously. We will never retaliate against anyone for raising an accessibility concern in good faith. If you believe we have not met our obligations, please contact our Accessibility Coordinator using the channels above. We will work with you to provide access to the requested content or service, and we will document and address the underlying issue.',
    ],
  },
  {
    title: 'Change Management',
    paragraphs: [
      'We aim to review this page periodically and after major redesigns or platform changes. Timing may vary based on workload, but we post updates when we make material changes and we adjust the “Last updated” date at that time.',
      'This statement describes our current accessibility goals and practices. It is not a contract, warranty, or guarantee. We will continue to meet our legal obligations regardless of how often this page is updated.',
    ],
  },
  {
    title: 'Developer Appendix (Technical Highlights)',
    paragraphs: [
      joinLines(
        '• Structure and semantics: Proper page title, language attribute, landmark regions, logical headings, lists, and tables with headers.',
        '• Keyboard and focus: All interactive elements reachable and operable by keyboard. Visible focus. No character-only shortcuts that trap focus.',
        '• Contrast and color: Minimum text contrast 4.5:1 and non-text UI contrast 3:1, with enhanced contrast where feasible.',
        '• Target size: Minimum 24 × 24 CSS px or adequate spacing per WCAG 2.2 SC 2.5.8.',
        '• Motion and animation: Provide user controls to pause movement. Avoid content that flashes.',
        '• Media: Captions and transcripts. Audio descriptions or descriptive transcripts where needed for meaningful access.',
        '• Errors and help: Clear error messages, programmatic associations, and consistent help options.',
        '• Telecommunications: Public numbers are relay-friendly. Staff are trained to accept 711 relay calls for scheduling and clinical coordination.',
      ),
    ],
  },
];

export default function AccessibilityScreen() {
  return <LegalPage title={`Accessibility at ${DOMAIN}`} lastUpdated={LAST_UPDATED} sections={sections} />;
}
