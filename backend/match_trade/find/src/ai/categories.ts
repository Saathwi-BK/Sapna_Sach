/** Keyword -> category table used by extractNeed. Extend as Part 2 adds categories. */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  sweets: ['sweet', 'sweets', 'mithai', 'laddu', 'ladoo', 'halwa', 'barfi', 'jalebi'],
  bakery: ['cake', 'cakes', 'bakery', 'cupcake', 'pastry', 'bread', 'cookies'],
  catering: ['catering', 'caterer', 'biryani', 'meals', 'buffet', 'food for'],
  tiffin: ['tiffin', 'home food', 'lunch box', 'dabba'],
  flowers: ['flower', 'flowers', 'garland', 'bouquet', 'florist'],
  decoration: ['decoration', 'decorator', 'decor', 'balloon', 'balloons', 'stage setup'],
  photography: ['photographer', 'photography', 'photo shoot', 'videographer', 'video shoot'],
  tailoring: ['tailor', 'stitching', 'stitch', 'blouse', 'alteration', 'saree fall'],
  clothing: ['clothes', 'clothing', 'saree', 'kurta', 'dress', 'shirt'],
  jewellery: ['jewellery', 'jewelry', 'necklace', 'bangles'],
  grocery: ['grocery', 'groceries', 'rice', 'dal', 'vegetables', 'provisions'],
  electronics: ['mobile repair', 'laptop', 'phone repair', 'electronics', 'charger'],
  electrician: ['electrician', 'wiring', 'fan repair'],
  plumbing: ['plumber', 'plumbing', 'tap', 'pipe leak'],
  carpentry: ['carpenter', 'carpentry', 'furniture', 'wardrobe'],
  handicrafts: ['handicraft', 'handicrafts', 'handmade', 'pottery'],
  gifts: ['gift', 'gifts', 'return gift', 'hamper'],
  printing: ['printing', 'flex banner', 'visiting card', 'invitation card'],
  tuition: ['tuition', 'tutor', 'coaching'],
  packaging: ['packaging', 'boxes', 'carry bags'],
  'wholesale-food': ['flour', 'maida', 'sugar', 'oil', 'ghee', 'spices', 'ingredients', 'dry fruits'],
  textile: ['fabric', 'cloth roll', 'textile', 'cotton'],
};

/** Categories that can reasonably serve each other (partial credit in scoring). */
export const RELATED: Record<string, string[]> = {
  sweets: ['bakery', 'catering', 'gifts'],
  bakery: ['sweets', 'catering'],
  catering: ['tiffin', 'sweets', 'bakery'],
  tiffin: ['catering'],
  flowers: ['decoration', 'gifts'],
  decoration: ['flowers', 'printing'],
  clothing: ['tailoring', 'textile'],
  tailoring: ['clothing', 'textile'],
  electronics: ['electrician'],
  electrician: ['electronics'],
  gifts: ['handicrafts', 'flowers', 'sweets'],
  handicrafts: ['gifts', 'carpentry'],
  carpentry: ['handicrafts'],
};

/** What a seller of X typically buys, as supplier categories (feature 46). */
export const SUPPLIER_MAP: Record<string, string[]> = {
  sweets: ['wholesale-food', 'packaging'],
  bakery: ['wholesale-food', 'packaging'],
  catering: ['wholesale-food', 'grocery', 'packaging'],
  tiffin: ['grocery', 'wholesale-food', 'packaging'],
  flowers: ['flowers'],
  decoration: ['flowers', 'printing', 'packaging'],
  tailoring: ['textile'],
  clothing: ['textile'],
  gifts: ['packaging', 'handicrafts'],
  handicrafts: ['textile', 'packaging'],
};
