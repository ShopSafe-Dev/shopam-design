import { LEGAL, type LegalDoc } from './types';

const { company: C, brand: B, site: S, email: E } = LEGAL;

export const PRIVACY: LegalDoc = {
  title: 'Privacy Policy',
  effective: LEGAL.effective,
  company: C,
  intro: `This policy explains how ${C} collects, uses and protects personal data when you use ${S} and the ${B} apps (the "Platform"). It is written to meet the Nigeria Data Protection Act 2023 (NDPA) and the Nigeria Data Protection Commission's General Application and Implementation Directive (GAID), and, for users in those places, the EU and UK GDPR.`,
  sections: [
    {
      title: 'Who we are',
      body: [
        `${C} ("we", "us"), based in ${LEGAL.location}, operates the Platform and is the data controller for the personal data described here. Vendors who sell on the Platform receive some of your data to fulfil your orders and are responsible for how they use it.`,
        `Questions, requests and complaints: ${E}.`,
      ],
    },
    {
      title: 'What we collect',
      body: [
        '- Account details: name, email, phone number, password (stored only as a one-way hash with a unique salt), profile picture. If you sign in with Google, we receive your name, email and Google account ID from Google; we never see your Google password.',
        '- Shop details (vendors): shop name, registered business name, CAC registration number, Tax ID, business address and location (state, area, map pin), logo and banner, payout bank account name and number, and any documents you choose to upload.',
        '- Orders and payments: what you order, prices, order status, delivery or pickup choice, delivery address, an optional map pin and rider phone number, messages with the vendor, disputes and refunds. Card details are handled by Monnify; we do not store full card numbers.',
        '- Content you post: posts, photos, videos, stories, reviews, comments, questions, reports, support tickets.',
        '- Activity: products and posts you save, like, follow or hide, interests you pick, story views, and (anonymously, without cookies) counts of how often posts are seen.',
        '- Technical data: IP address, device and browser type, and security logs (sign-ins, important account actions) kept to protect accounts and investigate abuse.',
        '- Marketing: whether you opted in to marketing emails, and, only if you did, whether a marketing email was opened or a link clicked.',
      ],
    },
    {
      title: 'How we use it and our lawful bases',
      body: [
        'Under the NDPA (section 25), and the EU/UK GDPR where they apply, we rely on these lawful bases:',
        '- Contract: to create your account, run orders, payments, escrow, payouts, deliveries, disputes and refunds, and to show shops and posts.',
        '- Legal obligation: tax, accounting and anti-fraud duties, verifying vendors (CAC, Tax ID, bank account), and answering lawful requests from authorities.',
        '- Legitimate interests: keeping the Platform safe (fraud and scam checks, moderation, security logs), improving the Platform, and personalising your feed from what you do on the Platform. You can object to these at any time.',
        '- Consent: marketing emails and their open/click tracking, optional notifications, and your device location when you press "My location". You can withdraw consent at any time; this does not affect what we did before.',
        'Automated checks: to protect buyers we run automatic rules (for example, many cancellations or complaints) that can flag a shop and hold its payouts. A member of staff always reviews a flag before any final decision, and you can ask us to explain or reconsider it.',
      ],
    },
    {
      title: 'Cookies and similar technologies',
      body: [
        'We only use what the Platform needs to work. We do not use advertising or third-party analytics cookies.',
        '- Sign-in cookie (essential): keeps you signed in securely. It cannot be read by scripts on the page.',
        '- Mode cookie (essential): remembers whether you are using the shopper or shop view.',
        '- Local storage on your device: your theme and a guest cart before you sign in.',
        'Google sets its own cookies only when you use "Continue with Google" or the address map at checkout. Because we do not use non-essential cookies, we do not show a cookie banner. If that changes, we will ask for your consent first.',
      ],
    },
    {
      title: 'Who we share data with',
      body: [
        'We never sell your personal data. We share it only as needed:',
        '- With the vendor of your order: your name, order details, delivery address, map pin and any phone number or note you add, so they can fulfil it.',
        '- With buyers: a shop\u2019s shop name, logo, city or area, ratings and public posts. Registered business names, CAC numbers, Tax IDs and bank details are never shown to buyers.',
        '- With service providers bound by contract to protect it: Monnify / Moniepoint (payments, refunds, payouts, bank-name checks), Amazon Web Services (hosting, storage, video processing and email), Google (sign-in and address search, if you use them), Aiven (product search), and Meta (WhatsApp order updates, only if you turn them on).',
        '- With authorities: tax authorities, regulators, courts or law enforcement where the law requires it, or to protect users from fraud or harm.',
        '- If our business is sold or merged, with the new owner, who must respect this policy.',
      ],
    },
    {
      title: 'Transfers outside Nigeria',
      body: [
        'Some of our providers store or process data outside Nigeria: our servers are hosted by Amazon Web Services in South Africa, and Google and other providers may process data in other countries, including the United States and the European Union.',
        'We only transfer data where the NDPA allows it (sections 41 to 43): to countries or recipients that give an adequate level of protection, or under binding contractual clauses that require them to protect it to NDPA standards. We record the basis for each transfer. For users in the EU, EEA or United Kingdom, we rely on adequacy decisions or on appropriate safeguards such as standard contractual clauses or the UK International Data Transfer Agreement.',
      ],
    },
    {
      title: 'How long we keep data',
      body: [
        '- Account data: while your account is open, then up to 2 years after closing (to handle disputes, fraud and legal claims), unless the law requires longer.',
        '- Orders, payments, payouts and invoices: for as long as tax and company law require (generally six years).',
        '- Stories: removed from the app after 24 hours and deleted within 48 hours. Uploaded video originals are deleted once processed.',
        '- Marketing data: until you unsubscribe, then only a record that you opted out.',
        '- Security logs: up to 2 years.',
        'When data is no longer needed we delete it or anonymise it securely.',
      ],
    },
    {
      title: 'Your rights',
      body: [
        'Under the NDPA (sections 34 to 38) you have the right to: be informed; access your data and get a copy; have inaccurate data corrected; have data deleted where there is no reason to keep it; restrict or object to processing (including for direct marketing and legitimate interests); data portability; withdraw consent; and not be subject to a decision based solely on automated processing that significantly affects you.',
        'If you are in the EU/EEA or the United Kingdom, you have the equivalent rights under the GDPR.',
        `To use a right, email ${E} from the email on your account. We will reply within 30 days. Many things you can do yourself in Settings: edit your details, turn notifications and marketing emails off, or close your account.`,
        'If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission (ndpc.gov.ng). In the UK you can complain to the Information Commissioner\u2019s Office (ico.org.uk), and in the EU to the data protection authority in your member state.',
      ],
    },
    {
      title: 'Children',
      body: [
        'The Platform is not directed at children under 13, and we do not knowingly collect their data. Users aged 13 to 17 may use the Platform only with the consent and supervision of a parent or guardian, as the NDPA requires. Shops must be run by adults. If you believe a child has given us personal data without that consent, contact us and we will delete it.',
      ],
    },
    {
      title: 'Security',
      body: [
        'We protect data with encrypted connections (HTTPS), encrypted storage, strong password hashing, signed time-limited links for private files, access controls for staff, and security logging. No system is completely secure, so we cannot guarantee absolute security.',
        'If a breach is likely to put your rights at risk, we will report it to the Nigeria Data Protection Commission within 72 hours of becoming aware of it, and tell you without undue delay where the risk to you is high.',
      ],
    },
    {
      title: 'Changes to this policy',
      body: [
        'We may update this policy from time to time. The effective date at the top shows when it was last changed. Significant changes will be shown in the app or sent by email before they apply.',
      ],
    },
    {
      title: 'Contact',
      body: [`${C}, ${LEGAL.location}. Email: ${E}. Website: ${S}.`],
    },
  ],
};
