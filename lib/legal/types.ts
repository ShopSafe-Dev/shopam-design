export interface LegalSection {
  title: string;
  /** Paragraphs. A paragraph starting with "- " is a bullet point. */
  body: string[];
}

export interface LegalDoc {
  title: string;
  effective: string;
  company: string;
  intro?: string;
  sections: LegalSection[];
}

/** Business details used in every legal document. Change them here only. */
export const LEGAL = {
  company: 'ShopSafeNG Online Solutions Limited',
  brand: 'ShopSafeNG',
  site: 'https://www.shopsafeng.com',
  email: 'support@shopsafeng.com',
  location: 'Rivers State, Nigeria',
  effective: '17 December 2026',
};
