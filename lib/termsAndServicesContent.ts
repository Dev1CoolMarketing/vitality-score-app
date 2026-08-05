export type TermsTextRun = {
  text: string;
  bold?: true;
};

export type TermsContentBlock = {
  style: string | null;
  isBullet: boolean;
  runs: TermsTextRun[];
};

export const TERMS_AND_SERVICES_LAST_UPDATED = 'August 5, 2026';
// 1.1 (2026-08-05): added the email/SMS security notice to §4.2. Recorded as
// termsVersion at sign-up, so existing accounts keep the version they accepted.
export const TERMS_AND_SERVICES_VERSION = '1.1';

export const TERMS_AND_SERVICES_BLOCKS: TermsContentBlock[] = [
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'TERMS AND CONDITIONS', bold: true },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'AND PRIVACY POLICY', bold: true },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'T-SHOTS' },
      { text: '  |' },
      { text: '  Biometric & Personal Health Data Platform' },
    ],
  },
  {
    style: null,
    isBullet: false,
    // Built from the constants above so the banner can't drift from the version
    // recorded at sign-up, the way the previous hardcoded literals did.
    runs: [
      { text: `Last Updated: ${TERMS_AND_SERVICES_LAST_UPDATED}` },
      { text: '  |' },
      { text: `  Version ${TERMS_AND_SERVICES_VERSION}` },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: '⚠  IMPORTANT', bold: true },
      { text: ' NOTICE — PLEASE READ CAREFULLY', bold: true },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'BY DOWNLOADING, INSTALLING, ACCESSING, OR USING THIS APPLICATION OR WEBSITE, YOU ACKNOWLEDGE THAT YOU HAVE READ, UNDERSTOOD, AND AGREE TO BE LEGALLY BOUND BY THESE TERMS AND CONDITIONS IN THEIR ENTIRETY. IF YOU DO NOT AGREE, DO NOT USE THIS SERVICE.', bold: true },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '1. ACCEPTANCE OF TERMS' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'These Terms and Conditions ("Terms"), together with our Privacy Policy, constitute a legally binding agreement between you ("User," "you," or "your") and T-Shots ("Company," "we," "us," or "our") governing your access to and use of the T-Shots application and associated website (collectively, the "Service").' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Your use of the Service signifies your unconditional acceptance of these Terms. We reserve the right to modify these Terms at any time. Continued use of the Service after changes are posted constitutes your acceptance of the revised Terms.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '2. NATURE OF THE SERVICE AND DATA COLLECTED' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The Service is a health and wellness tracking platform that collects, processes, and stores sensitive personal information, including but not limited to:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Biometric data (heart rate, blood pressure, glucose levels, weight, body composition, sleep patterns, activity data)' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Personal health information and medical history voluntarily submitted by users' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Device identifiers, IP addresses, and usage analytics' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Location data (where permitted and enabled by the user)' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'User-generated content including notes, goals, and health logs' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The Service is NOT a medical device, medical provider, or healthcare service. ', bold: true },
      { text: 'Nothing in this Service constitutes medical advice, diagnosis, or treatment.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '3. DISCLAIMER OF WARRANTIES' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'THE SERVICE IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED. ', bold: true },
      { text: 'To the fullest extent permitted by applicable law, the Company expressly disclaims all warranties, including but not limited to:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Implied warranties of merchantability, fitness for a particular purpose, and non-infringement' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Warranties that the Service will be uninterrupted, error-free, or free from viruses or harmful components' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Warranties regarding the accuracy, reliability, completeness, or timeliness of any data, content, or information provided through the Service' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Warranties that the Service will meet your specific requirements or expectations' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Warranties that defects or errors will be corrected' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '4. LIMITATION OF LIABILITY AND INDEMNIFICATION' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.1 Limitation of Liability' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE COMPANY, ITS AFFILIATES, OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, LICENSORS, AND SERVICE PROVIDERS SHALL NOT BE LIABLE FOR ANY:', bold: true },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Indirect, incidental, special, consequential, punitive, or exemplary damages' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Loss of profits, revenue, data, goodwill, or other intangible losses' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Damages resulting from unauthorized access to or alteration of your data' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Damages resulting from any third-party conduct or content' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Damages arising from a data breach, cyberattack, ransomware, malware, or unauthorized system intrusion' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Damages arising from the failure of security measures, encryption, or data protection systems, even if we have been advised of the possibility of such damages' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.1(a) Free Tier Users' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'AGGREGATE LIABILITY CAP — FREE TIER: ', bold: true },
      { text: 'If you are accessing the Service under a free, no-cost plan or subscription tier, and have made no monetary payment to the Company for the Service or any feature thereof during the preceding twelve (12) months, our total aggregate cumulative liability to you for ALL claims of any kind arising under or related to these Terms, the Service, or any data breach or security incident shall not exceed ' },
      { text: 'ZERO U.S. DOLLARS ($0.00)', bold: true },
      { text: '. You expressly acknowledge that: (' },
      { text: 'i' },
      { text: ') you have paid no monetary consideration whatsoever for the Service; (ii) the Service is offered as a gratuitous, no-cost benefit; (iii) this zero-dollar limitation reflects the full and fair allocation of risk for a service provided at no charge; and (iv) without this limitation the Company could not sustainably offer any free tier. If you do not accept this limitation, your sole and exclusive remedy is to immediately discontinue all use of the Service.' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Notwithstanding the foregoing, to the extent any court of competent jurisdiction determines that a zero-dollar cap is unenforceable, our maximum liability to free-tier users shall be limited to ONE U.S. DOLLAR ($1.00) as a fallback minimum, which the parties agree represents a reasonable nominal sum reflecting the absence of any paid consideration.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.1(b) Paid Tier Users' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'AGGREGATE LIABILITY CAP — PAID TIER: ', bold: true },
      { text: 'If you are accessing the Service under a paid subscription, in-app purchase, or any plan for which you have made monetary payment to the Company, our total aggregate cumulative liability to you for ALL claims of any kind arising under or related to these Terms, the Service, or any data breach or security incident shall not exceed ' },
      { text: 'the lesser of: (a) the total fees actually paid by you to the Company in the one (1) calendar month immediately preceding the ', bold: true },
      { text: 'date the claim arose, or (b) TEN U.S. DOLLARS ($10.00)', bold: true },
      { text: ' — whichever amount is smaller. For the avoidance of doubt, this cap is calculated based solely on amounts you directly paid to the Company for Service access and expressly excludes third-party app store fees, taxes, device costs, or any other incidental expenditures.' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Example: If you pay $7.99/month, your maximum recoverable damages are $7.99. If you pay $49.99/month, your maximum recoverable damages are $10.00. This dual-ceiling formula is intentional and was disclosed to you prior to your acceptance of these Terms.' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'If you transitioned between free and paid tiers during the one-month lookback period, liability shall be calculated on a pro-rated daily basis for only those days in the lookback month on which you held an active paid subscription. Amounts paid via third-party platforms (e.g., Apple App Store, Google Play) are subject to those platforms\' own refund and dispute policies, which may independently further limit your available recovery.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.1(c) General Provisions Applicable to All Tiers' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The parties expressly agree that the applicable liability cap set forth in Sections 4.1(a) and 4.1(b) shall apply: (' },
      { text: 'i' },
      { text: ') regardless of the form of action (contract, tort, negligence, strict liability, statute, or otherwise); (ii) even if the Company has been advised of the possibility of such damages; (iii) even if any limited remedy provided herein fails of its essential purpose; and (iv) on a per-user, per-incident, and aggregate lifetime basis. The existence of multiple claims shall not expand this cap. You agree that these limitations are a fundamental element of the basis of the bargain between you and the Company, and that the Company would not have provided the Service absent these limitations.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.2 Data Breach and Cybersecurity Disclaimer' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'YOU EXPRESSLY ACKNOWLEDGE AND AGREE THAT:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'No data transmission over the internet or electronic storage method is 100% secure. While we implement commercially reasonable security measures, we CANNOT guarantee absolute security of your data.' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'In the event of a data breach, cyberattack, or unauthorized access, the Company\'s liability shall be strictly limited as set forth in Section 4.1.' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'You assume all risk associated with the electronic transmission and storage of your biometric and personal health data.' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Email and SMS are not secure channels. While we attempt to send messages securely, they may not remain encrypted in transit and could be intercepted or viewed by a third party. Once a message is delivered, anyone with access to the recipient\'s email account, phone, or device can read it, including any results you choose to send. If you email or export a report from the Service, you select the recipient and accept these risks. This does not waive any rights you have under applicable law, nor our obligation to use reasonable safeguards for information in our possession. See the Privacy Policy for more, including more secure alternatives.' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'The Company shall not be liable for any breach resulting from actions of third-party service providers, vendors, or infrastructure providers outside our direct control.' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'You waive any right to seek damages related to security incidents beyond the limits described in Section 4.1.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '4.3 User Indemnification' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'You agree to indemnify, defend, and hold harmless the Company and its affiliates, officers, directors, employees, contractors, agents, licensors, and service providers from and against ' },
      { text: 'any and all' },
      { text: ' claims, liabilities, damages, judgments, awards, losses, costs, expenses, or fees (including reasonable attorneys\' fees) arising out of or relating to:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Your violation of these Terms' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Your use or misuse of the Service' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Your violation of any applicable law, regulation, or third-party rights' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Any information or data you submit to the Service' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '5. DATA SECURITY PRACTICES' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'We implement commercially reasonable technical, administrative, and physical safeguards designed to protect your data, including:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Encryption of data in transit using industry-standard TLS/SSL protocols' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Encryption of sensitive data at rest' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Access controls and authentication requirements' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Regular security assessments and vulnerability testing' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Employee training on data handling and security' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'However, you acknowledge that despite our efforts, no security system is ' },
      { text: 'impenetrable' },
      { text: ' and we cannot guarantee that unauthorized parties will never be able to defeat our security measures. In the event of a data breach affecting your personal information, we will notify you as required by applicable law.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '6. PRIVACY AND DATA USE' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '6.1 Data Collection and Use' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'We collect and process your personal and biometric data solely for the purposes of providing and improving the Service. Specifically, we may use your data to:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Operate, maintain, and improve the Service' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Personalize your experience and deliver relevant content' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Conduct analytics and research to enhance health insights (in aggregated, de-identified form only)' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Comply with legal obligations and enforce our Terms' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Communicate with you about the Service, updates, and promotions (with your consent where required)' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '6.2 Data Sharing and Disclosure' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'We do not sell your personal health or biometric data to third parties. We may share your data in the following limited circumstances:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'With trusted service providers who assist in operating the Service, subject to confidentiality agreements' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'When required by law, court order, or governmental authority' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'In connection with a merger, acquisition, or sale of company assets (with prior notice to you)' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'With your explicit written consent' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '6.3 Data Retention' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'We retain your personal data for as long as your account remains active or as needed to provide the Service, comply with legal obligations, resolve disputes, and enforce our agreements. Upon account deletion, we will delete or anonymize your data within 90 days, except where retention is required by law.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '6.4 Your Rights' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Depending on your jurisdiction, you may have the right to: access your personal data, correct inaccurate data, request deletion of your data, restrict or object to processing, and data portability. To exercise these rights, contact us at team@drvigor.com.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '7. COMPLIANCE WITH APPLICABLE LAWS' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The Service is designed to comply with applicable data protection regulations, including but not limited to the Health Insurance Portability and Accountability Act (HIPAA) where applicable, the California Consumer Privacy Act (CCPA/CPRA), the General Data Protection Regulation (GDPR) for EU/EEA users, and other applicable state and federal privacy laws.' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'IMPORTANT: ', bold: true },
      { text: 'This Service is NOT a Covered Entity or Business Associate under HIPAA unless explicitly stated. The health data you store in this Service may not receive HIPAA protections. You should not use this Service as a substitute for HIPAA-compliant medical recordkeeping.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '8. CONSENT TO COLLECT BIOMETRIC DATA' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'By using the Service, you provide explicit, informed consent to the collection, processing, and storage of your biometric data as described herein. This consent is:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Voluntary — you may withdraw consent at any time by deleting your account' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Informed — you have been provided with this policy describing how your data will be used' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Specific — your biometric data will only be used for the purposes described in these Terms' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'In jurisdictions requiring specific biometric data consent (including Illinois Biometric Information Privacy Act (BIPA), Texas, and Washington state laws), your use of the Service constitutes written consent to our biometric data practices. We will not retain biometric data beyond the periods necessary for the stated purposes.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '9. FORCE MAJEURE' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The Company shall not be liable for any failure or delay in performance resulting from circumstances beyond our reasonable control, including but not limited ' },
      { text: 'to:' },
      { text: ' acts of God, natural disasters, war, terrorism, civil unrest, governmental actions, internet or telecommunications failures, cyberattacks by third parties, power outages, or other events outside our reasonable control. This provision expressly includes third-party cyberattacks, distributed denial-of-service (DDoS) attacks, ransomware incidents, and other malicious acts by unknown third parties.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '10. DISPUTE RESOLUTION AND ARBITRATION' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '10.1 Binding Arbitration' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'PLEASE READ THIS SECTION CAREFULLY. IT AFFECTS YOUR LEGAL RIGHTS, INCLUDING YOUR RIGHT TO FILE A LAWSUIT IN COURT.' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Any dispute, claim, or controversy arising from or relating to these Terms or the Service shall be resolved by binding individual arbitration administered by the American Arbitration Association (AAA) under its Consumer Arbitration Rules. YOU AND THE COMPANY EACH WAIVE THE RIGHT TO A JURY TRIAL AND THE RIGHT TO PARTICIPATE IN A CLASS ACTION LAWSUIT OR CLASS-WIDE ARBITRATION.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '10.2 Class Action Waiver' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'ALL CLAIMS MUST BE BROUGHT IN YOUR INDIVIDUAL CAPACITY AND NOT AS A PLAINTIFF OR CLASS MEMBER IN ANY PURPORTED CLASS, COLLECTIVE, OR REPRESENTATIVE ' },
      { text: 'PROCEEDING. The arbitrator may not consolidate more than one person\'s claims and may not preside over any form of class or representative proceeding.' },
    ],
  },
  {
    style: 'Heading2',
    isBullet: false,
    runs: [
      { text: '10.3 Governing Law and Venue' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'These Terms shall be governed by and construed in accordance with the laws of the State of California, without regard to conflict of law principles. To the extent any dispute is not subject to arbitration, you consent to the exclusive jurisdiction of the federal and state courts located in Orange County, California.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '11. ACCOUNT SECURITY AND USER RESPONSIBILITIES' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'You are solely responsible for:' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Maintaining the confidentiality of your account credentials' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'All activities that occur under your account' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Notifying us immediately of any unauthorized access or security breach at team@drvigor.com' },
    ],
  },
  {
    style: 'ListParagraph',
    isBullet: true,
    runs: [
      { text: 'Ensuring that your use of the Service complies with all applicable laws' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'The Company shall not be liable for any loss or damage arising from your failure to safeguard your account credentials or any unauthorized use of your account resulting from your own negligence.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '12. TERMINATION' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'We reserve the right to suspend or terminate your access to the Service at our sole discretion, without prior notice, for any reason, including if we believe you have violated these Terms. Upon termination, your right to use the Service ceases immediately. Sections relating to limitation of liability, indemnification, dispute resolution, and disclaimers shall survive termination.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '13. SEVERABILITY AND ENTIRE AGREEMENT' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'If any provision of these Terms is found to be invalid, illegal, or unenforceable, the remaining provisions shall continue in full force and effect. These Terms, together with our Privacy Policy and any other agreements you ' },
      { text: 'enter into' },
      { text: ' with us, constitute the entire agreement between you and the Company with respect to the Service and supersede all prior agreements and understandings.' },
    ],
  },
  {
    style: 'Heading1',
    isBullet: false,
    runs: [
      { text: '14. CONTACT INFORMATION' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'If you have questions about these Terms or our data practices, please contact us:' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'T-SHOTS', bold: true },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Attention: Legal / Privacy Team' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: '' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Email: team@drvigor.com' },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'Privacy: Mail: Privacy Team, T-Shots, 16460 Bake Pkwy., Irvine, CA 92618' },
    ],
  },
  // {
  //   style: null,
  //   isBullet: false,
  //   runs: [
  //     { text: 'Security Incidents: security@yourcompany.com' },
  //   ],
  // },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'USER ACKNOWLEDGMENT', bold: true },
    ],
  },
  {
    style: null,
    isBullet: false,
    runs: [
      { text: 'By using this Service, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions and Privacy Policy, including all limitations of liability, disclaimers, and the binding arbitration clause.' },
    ],
  },


];
