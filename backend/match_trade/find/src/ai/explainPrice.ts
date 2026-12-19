export interface PriceRange {
  count: number;
  min: number;
  p25: number;
  median: number;
  p75: number;
  max: number;
}

export interface PriceExplanation {
  position: 'below' | 'typical' | 'above' | 'unknown';
  text: string;
  isEstimate: boolean;
}

/** explainPrice (feature 31): plain-words position of a price, with guesses clearly labelled. */
export function explainPrice(price: number, range: PriceRange | null, category: string): PriceExplanation {
  if (!range || range.count < 3) {
    return {
      position: 'unknown',
      isEstimate: true,
      text: `Not enough nearby ${category} listings to compare yet. This is a guess, not a market price.`,
    };
  }
  const guess = range.count < 8;
  const label = guess ? ' This is a rough guess because only ' + range.count + ' listings were found.' : '';
  if (price < range.p25) {
    return { position: 'below', isEstimate: guess, text: `₹${price} is lower than most nearby ${category} prices (typical is ₹${Math.round(range.p25)} to ₹${Math.round(range.p75)}). You may be underpricing.${label}` };
  }
  if (price > range.p75) {
    return { position: 'above', isEstimate: guess, text: `₹${price} is higher than most nearby ${category} prices (typical is ₹${Math.round(range.p25)} to ₹${Math.round(range.p75)}). It may sell slower unless yours is special.${label}` };
  }
  return { position: 'typical', isEstimate: guess, text: `₹${price} is in the usual range for nearby ${category} (₹${Math.round(range.p25)} to ₹${Math.round(range.p75)}, middle about ₹${Math.round(range.median)}).${label}` };
}
