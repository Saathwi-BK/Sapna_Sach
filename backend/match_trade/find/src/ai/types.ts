export type AiSource = 'rules' | 'llm';

export interface StructuredNeed {
  category: string;
  budget: number | null;
  area: string | null;
  neededBy: string | null; // YYYY-MM-DD
  details: string;
  quantity: number | null;
  occasion: string | null;
  language: string;
  confidence: number; // 0..1
  missing: string[];
  source: AiSource;
}

export interface Candidate {
  shopId: string;
  ownerId: string;
  name: string;
  category: string;
  distanceM: number;
  languages: string[];
  tags: string[];
  titles: string[];
  priceMin: number | null;
  priceMax: number | null;
  createdAt: Date;
}

export interface ScoringNeed {
  category: string;
  budget: number | null;
  language: string;
  occasion: string | null;
  details: string;
}

export interface Reason {
  factor: 'category' | 'distance' | 'budget' | 'language' | 'occasion' | 'keywords' | 'newShop';
  score: number;
  note: string;
}

export interface ScoredMatch {
  candidate: Candidate;
  score: number;
  reasons: Reason[];
}
