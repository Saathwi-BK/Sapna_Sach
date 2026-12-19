export interface AlertRow {
  id: string;
  userId: string;
  category: string | null;
  keywords: string[];
  maxPrice: number | null;
  distanceM: number | null; // distance from the alert location to the post, if both known
  radiusM: number;
}

export interface NewPost {
  category: string;
  title: string;
  price: number | null;
}

/** matchAlerts (feature 57): which saved alerts does a new post satisfy? */
export function matchAlerts(post: NewPost, alerts: AlertRow[]): AlertRow[] {
  const title = post.title.toLowerCase();
  return alerts.filter((a) => {
    if (a.category && a.category !== post.category) return false;
    if (a.maxPrice !== null && post.price !== null && post.price > a.maxPrice) return false;
    if (a.distanceM !== null && a.distanceM > a.radiusM) return false;
    if (a.keywords.length > 0 && !a.keywords.some((k) => title.includes(k.toLowerCase()))) return false;
    // An alert with no filters would match everything; require at least one.
    return Boolean(a.category) || a.keywords.length > 0;
  });
}
