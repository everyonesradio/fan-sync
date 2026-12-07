export type LegalSection = {
  id: string;
  heading: string;
  body: string[];
  list?: string[];
};

export type LegalDoc = {
  title: string;
  updated: string;
  draft: boolean;
  summary: string[];
  sections: LegalSection[];
};
