// Template-based logo and poster as SVG. All user text is escaped.
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const colour = (c: string | undefined, d: string) => /^#[0-9a-fA-F]{6}$/.test(c ?? '') ? c! : d;

function lines(text: string, width: number): string[] {
  const out: string[] = [''];
  for (const w of text.split(/\s+/)) {
    if ((out.at(-1) + ' ' + w).trim().length > width && out.at(-1)) out.push(w);
    else out[out.length - 1] = (out.at(-1) + ' ' + w).trim();
  }
  return out.slice(0, 5);
}
const block = (text: string, y: number, size: number, width: number, fill: string) =>
  lines(text, width).map((l, i) => `<text x="540" y="${y + i * size * 1.3}" font-size="${size}" fill="${fill}" text-anchor="middle" font-family="Noto Sans, sans-serif">${esc(l)}</text>`).join('');

export function renderPoster(o: { headline: string; text: string; shopName: string; template: 'bold' | 'light'; colours?: string[] }): string {
  const primary = colour(o.colours?.[0], '#8A2D1C'), accent = colour(o.colours?.[1], '#F4B942');
  const bg = o.template === 'bold' ? primary : '#FFFDF7', ink = o.template === 'bold' ? '#FFFFFF' : '#1F1F1F';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="${bg}"/><rect y="920" width="1080" height="160" fill="${accent}"/>${block(o.headline, 280, 88, 20, ink)}${block(o.text, 620, 48, 36, ink)}${block(o.shopName, 1020, 52, 32, '#1F1F1F')}</svg>`;
}

export function renderLogo(name: string, colours: string[]): string {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(w => [...w][0] ?? '').join('').toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><circle cx="256" cy="256" r="240" fill="${colour(colours[0], '#8A2D1C')}"/><text x="256" y="320" font-size="180" fill="${colour(colours[1], '#F4B942')}" text-anchor="middle" font-family="Noto Sans, sans-serif">${esc(initials)}</text></svg>`;
}
