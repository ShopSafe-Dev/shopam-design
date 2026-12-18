import { LEGAL, type LegalDoc } from './types';

const { company: C, brand: B, site: S, email: E } = LEGAL;

export const RETURNS: LegalDoc = {
  title: 'Returns and Refunds',
  effective: LEGAL.effective,
  company: C,
  intro: `This policy explains cancellations, returns and refunds for orders placed on ${S}. It forms part of our Terms of Service. Products are sold by independent shops; ${C} holds your payment until the order is completed, which is how we can refund you. Nothing in this policy limits your rights under the Federal Competition and Consumer Protection Act 2018 (FCCPA) or the consumer laws of your country.`,
  sections: [
    {
      title: 'Before you pay: cancel any time',
      body: [
        'You can cancel an order at any step before payment, at no cost, from the order page. Orders the shop does not answer in time are cancelled automatically.',
      ],
    },
    {
      title: 'After you pay, before it ships',
      body: [
        `If you need to cancel a paid order that has not shipped, contact the shop in the order chat or email ${E}. If the shop has not started work on a made-to-order item, you get a full refund; otherwise a reasonable cancellation charge for work already done may apply.`,
        'If the shop has not shipped your paid order within 7 days of payment, the order is cancelled automatically and you are refunded in full.',
        'If the shop cancels your paid order before shipping it (for example because the item is out of stock), the order is cancelled straight away and you are refunded in full. We cannot make a shop sell, but you can report the cancellation from the order page. If our team finds it was unfair, it counts against the shop.',
      ],
    },
    {
      title: 'Faulty, damaged, wrong or not as described',
      body: [
        'If an item arrives faulty, damaged, unsafe, or is not what you ordered or not as described, you can return it at no cost to you and get a full refund, including the delivery fee. You can raise this:',
        '- in the app within 7 days of handover (fastest: the payment is still held, so nothing has been paid to the shop yet), or',
        `- by emailing ${E} for up to 3 months after handover, for faults that only show with use. These later claims are decided case by case, based on the item, how it was used and the evidence.`,
        'Please include your order number and photos or a video of the problem. We tell you how to send the item back; return delivery is paid by the shop or by us, never by you. Depending on what the law and the situation call for, the remedy may be a repair, a replacement or a full refund.',
      ],
    },
    {
      title: 'Not received',
      body: [
        'If your order was shipped but you have not received it 4 days later, use "Haven\u2019t received it? Report it" on the order page. The payment stays on hold while we investigate. If the shop cannot show it was delivered to you, you are refunded in full.',
        'Never give your handover code before the order is in your hands. Giving the code confirms delivery: a claim that you never received an order whose code you handed over may not be accepted.',
      ],
    },
    {
      title: 'Changed your mind',
      body: [
        'For most items you may also return an order you simply changed your mind about within 7 days of handover, if it is unused, in its original condition and packaging, with tags attached. Contact us in the app or by email first. For change-of-mind returns you pay the return delivery, and the original delivery fee is not refunded.',
      ],
    },
    {
      title: 'Items that cannot be returned for change of mind',
      body: [
        'For health, hygiene and fairness reasons, the following can only be returned if they are faulty, damaged, unsafe, or not what you ordered:',
        '- Perishable items: fresh food, eggs, fresh juices, flowers and similar.',
        '- Intimate and hygiene-sensitive items: underwear, lingerie, swimwear, socks, earrings and body jewellery, unless still sealed in their tamper-proof packaging.',
        '- Opened cosmetics and personal care: skincare, perfume, make-up, hair extensions and wigs, and grooming tools once the seal or packaging has been opened.',
        '- Custom-made or personalised items: goods made to your measurements, engraved items, and items made to order for you.',
        '- Unsealed digital items: software, games or media whose seal has been broken, and vouchers or activation codes once revealed.',
        '- Opened consumables and health items: supplements, baby formula, medical supplies, and mattresses or pillows once removed from their hygienic wrapping.',
        '- Clearance or "as-is" items, for the specific flaws that were clearly shown to you before you paid.',
      ],
    },
    {
      title: 'How refunds are paid',
      body: [
        'When a refund is approved we tell you in the app and by email. We pay it within 10 working days of approval (or of us receiving the returned item, where a return is needed). Your bank may take a few more days to show it.',
        'Where the money goes: if you paid by bank transfer, it goes back to the account you paid from. Because of our payment partner\'s rules we cannot refund card payments to cards for now, so card payments are refunded by bank transfer to the refund account you add in Settings. If you have not added one, our support team will ask you for your bank details.',
        `${B} does not hold store credit or wallet balances; every refund is paid back to you.`,
        'Discounts: if a promo code or discount was used, you are refunded the amount you actually paid.',
      ],
    },
    {
      title: 'How we decide',
      body: [
        'Raising a problem opens a review. We look at the evidence from you and from the shop (photos, messages, delivery proof). If the shop is right, the order proceeds as normal. If you are right, you get your money back. Staff decisions are explained to you, and you can reply with more evidence.',
      ],
    },
    {
      title: 'Contact',
      body: [`Returns and refund questions: ${E}. ${C}, ${LEGAL.location}. ${S}`],
    },
  ],
};
