import { LEGAL, type LegalDoc } from './types';

const { company: C, brand: B, site: S, email: E } = LEGAL;

export const TERMS: LegalDoc = {
  title: 'Terms of Service',
  effective: LEGAL.effective,
  company: C,
  intro: `These terms of service ("Terms") govern your use of ${S} and the ${B} apps (together, the "Platform"), operated by ${C} ("we", "us"). By using the Platform you agree to these Terms. If you do not agree, please do not use the Platform.`,
  sections: [
    {
      title: 'What ShopSafeNG is',
      body: [
        `${B} is an online marketplace. Independent shops ("vendors") list and sell their own products and services; shoppers ("buyers") buy from them. Unless a listing clearly says it is sold by ${C}, the contract of sale is between the buyer and the vendor, and the vendor is responsible for the product, its description, its quality and its delivery.`,
        `${C} runs the Platform, takes payment from buyers through our payment provider, holds it until the order is completed (escrow), pays the vendor, and helps resolve problems through our dispute process. Our own obligations to you are set out in these Terms, our Privacy Policy and our Returns and Refunds Policy.`,
      ],
    },
    {
      title: 'Eligibility',
      body: [
        'You must be at least 13 years old to use the Platform. If you are under 18, you confirm that a parent or guardian has agreed to these Terms on your behalf and supervises your use. You must be 18 or older to open a shop.',
        'You confirm that the information you give us is accurate and that you will keep it up to date.',
      ],
    },
    {
      title: 'Accounts',
      body: [
        `You create an account with an email and password. You are responsible for keeping your login details confidential and for all activity under your account. Tell us immediately at ${E} if you suspect unauthorised use.`,
        'We may suspend, restrict or close accounts that breach these Terms, put other users at risk, or that we are required to act on by law. A shop that staff suspend is hidden from buyers and its payouts are held until the matter is resolved.',
      ],
    },
    {
      title: 'Shops (vendors)',
      body: [
        'To sell on the Platform a vendor must:',
        '- give their registered business name exactly as on their CAC certificate, and a shop name that buyers will see;',
        '- have their CAC registration approved before the shop goes live. Until then the shop can be set up but buyers cannot see it or order from it. If it is not approved within 90 days of sign-up, selling is locked until it is;',
        '- have their Tax ID approved and a verified payout bank account in the business name before any payout is sent. Money for completed orders waits safely until then;',
        '- describe products accurately, with honest prices, photos and stock levels, and only sell items they are legally allowed to sell;',
        '- accept or decline orders, quote delivery fees or agree to pickups promptly, and ship paid orders within 7 days of payment. A paid order not shipped within 7 days is cancelled and the buyer is refunded in full;',
        '- mark an order as shipped only once the package has actually left them;',
        '- never ask a buyer to pay outside the Platform, or move an order off the Platform.',
        `We may ask for documents through our support channel, run automated checks for fraud (for example unusual cancellations or many complaints), hold payouts while we review a shop, and remove listings that break these Terms or the law.`,
        `Vendors pay ${B} a platform fee on each completed order, as shown in the vendor dashboard. Discounts that ${B} funds (promo codes, first-order offers) never reduce the vendor's payout. Sales a vendor runs are funded by the vendor.`,
      ],
    },
    {
      title: 'Orders',
      body: [
        'Placing an order sends a request to the vendor. The vendor accepts or declines it. The buyer then chooses delivery or pickup:',
        '- Delivery: the vendor sets a delivery fee, which the buyer must accept before paying.',
        '- Pickup: the vendor must agree to the pickup before the buyer can pay.',
        'The order is confirmed when payment succeeds. Before that, the buyer can cancel at any step at no cost, and unanswered orders are cancelled automatically after the time limits shown in the app.',
        'Prices are set by vendors and shown in Naira. Value Added Tax (VAT) is included in the price you see at checkout. Delivery times are estimates given by the vendor.',
        'Handover code: once your order is shipped or ready for pickup, the app shows you a code. Give it to the vendor or their rider only when the order is in your hands and you have checked it. Giving the code confirms delivery and starts the 7-day period in which you can raise a problem. A complaint about an order whose code you handed over before receiving it may not be accepted.',
        'If you have not received a shipped order 4 days after it was shipped, you can report it as not received in the app.',
      ],
    },
    {
      title: 'Payments and escrow',
      body: [
        `Payments are processed by our payment provider, Monnify (Moniepoint). We do not see or store your full card details.`,
        `${C} holds the payment until the order is completed: the vendor confirms handover with your code and the 7-day problem window passes with no open dispute. We then pay the vendor, minus the platform fee. If an order is cancelled or a dispute is decided in your favour, we refund you as set out in the Returns and Refunds Policy.`,
        `We do not offer wallets, stored balances or withdrawals for buyers. Refunds of bank transfer payments go back to the account you paid from. Because of our payment partner's rules, card payments cannot be refunded to cards for now; they are refunded by bank transfer to the refund account you add in Settings.`,
      ],
    },
    {
      title: 'Problems, disputes and refunds',
      body: [
        `If something is wrong with an order, raise it in the app (or email ${E}). We review the evidence from both sides and decide: if the vendor wins, the order proceeds as normal; if the buyer wins, the money is refunded. Details, including returns of faulty items, are in the Returns and Refunds Policy, which forms part of these Terms.`,
      ],
    },
    {
      title: 'Your content',
      body: [
        'If you post products, posts, videos, stories, reviews, comments, questions or messages, you keep ownership of them but give us a worldwide, royalty-free licence to host, display, adapt (for example resize or stream videos) and reproduce them in connection with the Platform and its promotion.',
        'You must not post anything unlawful, defamatory, infringing, misleading, hateful or abusive, or anything that endangers others. You are responsible for what you post. We may remove content and act on reports from other users at our discretion. Stories are removed automatically after 24 hours.',
      ],
    },
    {
      title: 'Acceptable use',
      body: [
        'You agree not to misuse the Platform, including by: attempting to gain unauthorised access; introducing malicious code; scraping content without permission; creating fake accounts, reviews or orders; harassing other users; selling prohibited, counterfeit or stolen goods; or using the Platform for fraud or any unlawful purpose. We may suspend access where we reasonably believe these Terms have been breached, and report suspected crime to the authorities.',
      ],
    },
    {
      title: 'Intellectual property',
      body: [
        `The Platform, its design, software, text, logos and the ${B} name are owned by or licensed to ${C} and are protected by copyright and trade mark laws. You may view and print pages for personal use but may not copy, reproduce or exploit them commercially without our written permission. Vendors are responsible for having the rights to the photos, videos and text they upload.`,
      ],
    },
    {
      title: 'Third-party services',
      body: [
        'The Platform uses third-party services, including Monnify for payments and Amazon Web Services for hosting and email. We do not control them and are not responsible for their content or practices; your use of them is also governed by their own terms.',
      ],
    },
    {
      title: 'Disclaimers',
      body: [
        'The Platform is provided "as is" and "as available". To the extent permitted by law we do not warrant that it will be uninterrupted, error-free or free of harmful components. Vendors, not us, are responsible for their listings and products.',
      ],
    },
    {
      title: 'Limitation of liability',
      body: [
        `To the fullest extent permitted by applicable law, ${C} is not liable for indirect, incidental, special or consequential loss, or loss of profit, data or goodwill, arising from your use of the Platform, and our total liability to you for any claim is limited to the fees you paid to us, or the order value we held, for the transaction concerned in the 12 months before the claim arose.`,
        'Nothing in these Terms excludes or limits liability that cannot be excluded or limited by law, including for death or personal injury caused by negligence, for fraud, or under consumer-protection laws that apply to you.',
      ],
    },
    {
      title: 'Your statutory rights',
      body: [
        'If you are a consumer in Nigeria, you have rights under the Federal Competition and Consumer Protection Act 2018 (FCCPA), including rights to information in plain language, to goods of good quality that match their description, and to return goods that are defective, unsafe or not what you ordered. Nothing in these Terms takes those rights away.',
        'If you are a consumer elsewhere, you may also have rights under the consumer-protection laws of your country, such as the Consumer Rights Act 2015 in the United Kingdom, the Consumer Rights Directive and national laws in the European Union, or the Australian Consumer Law. Nothing in these Terms affects those rights.',
      ],
    },
    {
      title: 'Termination',
      body: [
        'You can close your account at any time from Settings. We may suspend or end your access if you breach these Terms or if we stop providing the Platform. Orders already paid are still completed or refunded under these Terms. Sections that by their nature should survive, including payments owed, intellectual property, disclaimers, limitation of liability and governing law, continue after termination.',
      ],
    },
    {
      title: 'Changes to these Terms',
      body: [
        'We may update these Terms from time to time. The effective date at the top shows when they were last changed. For material changes we will notify you in the app or by email before they apply. Continued use of the Platform after a change means you accept the updated Terms.',
      ],
    },
    {
      title: 'Governing law and disputes',
      body: [
        `These Terms are governed by the laws of the Federal Republic of Nigeria, and the courts of Rivers State have jurisdiction over any dispute, subject to any mandatory consumer-protection rules that give you the right to bring a claim where you live. Before starting legal proceedings, please contact us at ${E} so we can try to resolve the matter. You may also complain to the Federal Competition and Consumer Protection Commission (FCCPC).`,
      ],
    },
    {
      title: 'Contact',
      body: [`${C}, ${LEGAL.location}. Email: ${E}. Website: ${S}.`],
    },
  ],
};
