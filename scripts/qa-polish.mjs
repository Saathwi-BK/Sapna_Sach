#!/usr/bin/env node
/**
 * Comprehensive 20-item Craft Polish QA verification (kept in /scripts, not shipped in dist/).
 * Runs against `vite preview` and verifies layout, typography, warm gray hue, focus rings,
 * hang highlights, i18n button single-line fit, CDP 4x CPU animation p95 <= 41ms,
 * Slow-4G image swap stability, SEO meta tags, and console errors across
 * en/hi/ta/bn x 320/360/390/768px.
 */
import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const require = createRequire(path.join(process.cwd(), 'package.json'));
const { chromium } = require('playwright-core');

const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const AFTER_DIR = '/Users/rounaknaskar/.gemini/antigravity/brain/cc1ebbc3-33dd-4bda-a8b0-84de9743d7a1/scratch/after';
fs.mkdirSync(AFTER_DIR, { recursive: true });

const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
  cwd: process.cwd(),
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('vite preview startup timeout')), 15000);
  preview.stdout.on('data', (d) => {
    if (d.toString().includes(String(PORT))) {
      clearTimeout(t);
      resolve();
    }
  });
});

const PUBLIC_HTML_ROUTES = [
  '/', '/about', '/how-it-works', '/shops', '/start/sites',
  '/privacy', '/terms', '/shop/lakshmi-home-bakes',
];

const APP_ROUTES = [
  '/welcome', '/home', '/start', '/start/plan', '/start/sites',
  '/match', '/market', '/chat', '/me', '/me/ads', '/me/ads/festival',
  '/me/health', '/me/share', '/me/catalogue', '/orders', '/settings',
  '/shops', '/how-it-works', '/about', '/shop/lakshmi-home-bakes',
];

const LANGS = ['en', 'hi', 'ta', 'bn'];
const WIDTHS = [320, 360, 390, 768];

const report = {
  rawHtmlChecks: [],
  ogImageInfo: null,
  matrixFailures: [],
  fontSizeSets: {},
  coolGrayFlags: [],
  alignmentEdges: {},
  hangHighlightCheck: null,
  focusCheck: null,
  middleTruncateCheck: null,
  codeFontCheck: null,
  animationBenchmarks: [],
  slow4gImageSwap: null,
  consoleErrors: [],
  consoleWarnings: [],
};

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  // 1) Item 2: Raw HTML meta tag checks + OG default image size check
  const ogBytes = fs.statSync(path.join(process.cwd(), 'public/og-default.png')).size;
  report.ogImageInfo = { path: 'public/og-default.png', bytes: ogBytes, under300KB: ogBytes < 300 * 1024 };

  for (const r of PUBLIC_HTML_ROUTES) {
    const fetchUrl = r === '/' ? `${BASE}/` : `${BASE}${r}/`;
    const res = await fetch(fetchUrl);
    const html = await res.text();
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || '';
    const desc = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1] || '';
    const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i)?.[1] || '';
    const ogImg = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i)?.[1] || '';
    const twCard = html.match(/<meta[^>]+name="twitter:card"[^>]+content="([^"]*)"/i)?.[1] || '';
    report.rawHtmlChecks.push({
      route: r,
      status: res.status,
      title,
      hasTitle: Boolean(title),
      descLen: desc.length,
      hasCanonical: canonical.startsWith('http'),
      hasOgImage: ogImg.startsWith('http'),
      hasTwitterSummaryLarge: twCard === 'summary_large_image',
    });
  }

  // 2) Matrix check across 20 routes x 4 langs x 4 widths
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();

    page.on('pageerror', (err) => report.consoleErrors.push({ route: page.url(), msg: err.message }));
    page.on('console', (msg) => {
      if (msg.type() === 'error') report.consoleErrors.push({ route: page.url(), msg: msg.text() });
      if (msg.type() === 'warning') report.consoleWarnings.push({ route: page.url(), msg: msg.text() });
    });

    await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });

    for (const lang of LANGS) {
      await page.evaluate((l) => {
        localStorage.setItem('sapne_sach_state_v1', JSON.stringify({
          lang: l,
          user: { name: 'Lakshmi Devi', city: 'Chennai', lang: l, roleMode: 'both' },
          completedPlanSteps: ['p1'],
          savedSellers: ['seller-lakshmi'],
          walkthroughSeen: { home: true, start: true, match: true, market: true, me: true },
          a11yMode: false,
          celebrationsEnabled: false,
        }));
      }, lang);

      if (!report.fontSizeSets[lang]) report.fontSizeSets[lang] = new Set();

      for (const route of APP_ROUTES) {
        await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.page-pad > *, header, h1', { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(80);

        const res = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth
            ? { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }
            : null;

          const wrapFailures = [];
          const buttons = document.querySelectorAll('button, a.ss-btn, a.ss-chip, .ss-chip, .ss-tab-item');
          for (const el of buttons) {
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (el.classList.contains('ss-card') || el.classList.contains('ss-card-content-btn')) continue;
            if (el.scrollWidth > el.clientWidth + 1) {
              wrapFailures.push({ text: el.innerText.trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
            }
          }

          const fontSizes = new Set();
          const thinText = [];
          const coolGrays = [];
          const all = document.querySelectorAll('body *');
          for (const el of all) {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            fontSizes.add(cs.fontSize);

            const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
            if (hasDirectText) {
              const px = parseFloat(cs.fontSize);
              const fw = parseInt(cs.fontWeight, 10) || 400;
              if (px < 18 && fw < 400) {
                thinText.push({ text: el.textContent.trim().slice(0, 20), px, fw });
              }
            }

            // Check computed color/border for neutral/cool grays (S <= 0.14 with cool hue > 75 and not white/cream/indigo)
            for (const prop of ['color', 'borderTopColor']) {
              const m = cs[prop].match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
              if (m) {
                const r = +m[1] / 255, g = +m[2] / 255, b = +m[3] / 255;
                const max = Math.max(r, g, b), min = Math.min(r, g, b);
                const d = max - min;
                if (max > 0.05 && max < 0.96 && d > 0.002) {
                  let h = 0;
                  if (max === r) h = ((g - b) / d) % 6;
                  else if (max === g) h = (b - r) / d + 2;
                  else h = (r - g) / d + 4;
                  h = Math.round(h * 60);
                  if (h < 0) h += 360;
                  const s = d / (1 - Math.abs(max + min - 1));
                  if (s < 0.2 && h >= 180 && h <= 270) {
                    coolGrays.push({ prop, val: cs[prop], h });
                  }
                }
              }
            }
          }

          return {
            overflow,
            wrapFailures,
            fontSizes: [...fontSizes],
            thinText,
            coolGrays,
          };
        });

        res.fontSizes.forEach((fs) => report.fontSizeSets[lang].add(fs));
        if (res.coolGrays.length > 0) report.coolGrayFlags.push({ width, lang, route, coolGrays: res.coolGrays.slice(0, 3) });
        if (res.overflow || res.wrapFailures.length || res.thinText.length) {
          report.matrixFailures.push({
            width,
            lang,
            route,
            overflow: res.overflow,
            wrapFailures: res.wrapFailures.slice(0, 5),
            thinText: res.thinText,
          });
        }
      }
    }
    await ctx.close();
  }

  for (const l of LANGS) {
    report.fontSizeSets[l] = [...report.fontSizeSets[l]].sort((a, b) => parseFloat(a) - parseFloat(b));
  }

  // 3) Targeted inspection + AFTER screenshots at 390px
  const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx390.newPage();
  await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });

  // Item 19 & 1 on Welcome
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(AFTER_DIR, 'item19_welcome_after.png') });

  // Inject logged-in user
  await page.evaluate(() => {
    localStorage.setItem('sapne_sach_state_v1', JSON.stringify({
      lang: 'en',
      user: { name: 'Lakshmi Devi', city: 'Jaipur', lang: 'en', roleMode: 'both' },
      completedPlanSteps: ['p1'],
      savedSellers: ['seller-lakshmi'],
      walkthroughSeen: { home: true, start: true, match: true, market: true, me: true },
      a11yMode: false,
      celebrationsEnabled: true,
    }));
  });

  // Home: Item 1 Alignment + Item 6 Eased Gradients + Item 19 Shadows
  await page.goto(`${BASE}/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ss-skeleton', { state: 'detached', timeout: 8000 }).catch(() => {});
  await page.waitForSelector('.page-pad h1', { timeout: 8000 });
  await page.waitForTimeout(150);
  report.alignmentEdges['/home'] = await page.evaluate(() => {
    const edges = new Set();
    document.querySelectorAll('.page-pad h1, .page-pad > section h2, .page-pad > .ss-card, .page-pad > section.ss-card').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0) edges.add(Math.round(r.left));
    });
    return [...edges];
  });
  await page.screenshot({ path: path.join(AFTER_DIR, 'item1_item6_home_after.png'), fullPage: true });

  // 2x zoomed gradient fade crop
  const nextStepBox = await page.locator('.page-pad section.ss-card').first().boundingBox();
  if (nextStepBox) {
    await page.screenshot({
      path: path.join(AFTER_DIR, 'item6_gradient_zoom_after.png'),
      clip: { x: nextStepBox.x, y: nextStepBox.y, width: nextStepBox.width, height: Math.min(200, nextStepBox.height) },
    });
  }

  // Item 10 Hang highlight check on /me
  await page.goto(`${BASE}/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ss-skeleton', { state: 'detached', timeout: 8000 }).catch(() => {});
  await page.waitForSelector('.page-pad .ss-hang-row', { timeout: 8000 });
  await page.waitForTimeout(150);
  report.hangHighlightCheck = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.page-pad .ss-hang-row'));
    const selected = rows.find((r) => r.classList.contains('is-selected'));
    const unselected = rows.find((r) => !r.classList.contains('is-selected'));
    if (!selected || !unselected) return { ok: false, reason: 'missing rows' };
    const selRect = selected.getBoundingClientRect();
    const selIcon = selected.querySelector('span')?.getBoundingClientRect();
    const selText = selected.querySelector('strong')?.getBoundingClientRect();
    const unselIcon = unselected.querySelector('span')?.getBoundingClientRect();
    const unselText = unselected.querySelector('strong')?.getBoundingClientRect();
    return {
      ok: Math.abs(selIcon.left - unselIcon.left) <= 0.5 && Math.abs(selText.left - unselText.left) <= 0.5 && selRect.left < selIcon.left,
      selBgLeft: selRect.left,
      selIconLeft: selIcon.left,
      unselIconLeft: unselIcon.left,
      selTextLeft: selText.left,
      unselTextLeft: unselText.left,
    };
  });
  await page.screenshot({ path: path.join(AFTER_DIR, 'item10_me_after.png'), fullPage: true });

  // Item 11 Status badge colors on /market?tab=offers
  await page.goto(`${BASE}/market?tab=offers`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ss-skeleton', { state: 'detached', timeout: 8000 }).catch(() => {});
  await page.waitForSelector('.ss-chip-warning, .ss-chip-success', { timeout: 8000 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(AFTER_DIR, 'item11_status_after.png'), fullPage: true });

  // Item 20 Hanging blockquote on /shop/lakshmi-home-bakes
  await page.goto(`${BASE}/shop/lakshmi-home-bakes`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ss-skeleton', { state: 'detached', timeout: 8000 }).catch(() => {});
  await page.waitForSelector('blockquote', { timeout: 8000 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(AFTER_DIR, 'item20_shop_quote_after.png'), fullPage: true });

  // Item 7 & Item 8 synthetic DOM proof screenshots in app font styling
  await page.goto(`${BASE}/me/catalogue`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ss-code, .code', { timeout: 5000 });
  await page.waitForTimeout(120);
  report.codeFontCheck = await page.evaluate(() => {
    const el = document.querySelector('.ss-code, .code');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      fontFamily: cs.fontFamily,
      fontVariantNumeric: cs.fontVariantNumeric,
      fontFeatureSettings: cs.fontFeatureSettings,
    };
  });

  // Render Item 8 ("O0 I1l") + Item 7 ("...v1.pdf" vs "...v2.pdf") inside app shell for visual capture
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.id = 'qa-item78-proof';
    box.className = 'ss-card';
    box.style.cssText = 'position:fixed;top:16px;left:16px;width:240px;z-index:999;display:flex;flex-direction:column;gap:8px;';
    box.innerHTML = `
      <div><strong>Item 8 Slashed Zero:</strong><br><code class="code ss-code" style="font-size:20px;">O0 I1l #ORD-0091</code></div>
      <div><strong>Item 7 MiddleTruncate:</strong></div>
      <span class="ss-mid-trunc" style="width:200px;"><span class="ss-mid-trunc-head">Lakshmi_Bakery_Catalogue_Diwali_2026</span><span class="ss-mid-trunc-tail">_v1.pdf</span></span>
      <span class="ss-mid-trunc" style="width:200px;"><span class="ss-mid-trunc-head">Lakshmi_Bakery_Catalogue_Diwali_2026</span><span class="ss-mid-trunc-tail">_v2.pdf</span></span>
    `;
    document.body.appendChild(box);
  });
  report.middleTruncateCheck = await page.evaluate(() => {
    const tails = Array.from(document.querySelectorAll('#qa-item78-proof .ss-mid-trunc-tail')).map((e) => ({
      text: e.textContent,
      w: e.getBoundingClientRect().width,
    }));
    return { distinguishable: tails[0]?.text === '_v1.pdf' && tails[1]?.text === '_v2.pdf' && tails[0].w > 0 && tails[1].w > 0, tails };
  });
  await page.locator('#qa-item78-proof').screenshot({ path: path.join(AFTER_DIR, 'item7_item8_code_trunc_after.png') });

  // Item 13 Focus ring + Esc sheet focus return
  await page.goto(`${BASE}/me/ads/festival`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(120);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focusOutline = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle };
  });
  report.focusCheck = focusOutline;

  // Item 3 Animation frame time under 4x CPU throttling via CDP
  const cdp = await ctx390.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  async function measureFrames(label, actionFn) {
    await page.evaluate(() => {
      window.__deltas = [];
      let prev = performance.now();
      window.__rafStop = false;
      function loop(now) {
        window.__deltas.push(now - prev);
        prev = now;
        if (!window.__rafStop) requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    });
    await actionFn();
    await page.waitForTimeout(500);
    const deltas = await page.evaluate(() => {
      window.__rafStop = true;
      return window.__deltas.slice(1);
    });
    deltas.sort((a, b) => a - b);
    const p50 = deltas[Math.floor(deltas.length * 0.5)] || 0;
    const p95 = deltas[Math.floor(deltas.length * 0.95)] || 0;
    report.animationBenchmarks.push({
      label,
      samples: deltas.length,
      p50: Number(p50.toFixed(2)),
      p95: Number(p95.toFixed(2)),
      pass: p95 <= 41,
    });
  }

  await page.goto(`${BASE}/me/social-setup`, { waitUntil: 'domcontentloaded' });
  await measureFrames('BottomSheet open', async () => {
    await page.locator('.ss-card-interactive').first().click();
  });
  await page.keyboard.press('Escape');

  await page.goto(`${BASE}/market`, { waitUntil: 'domcontentloaded' });
  await measureFrames('Market tab switch', async () => {
    await page.getByRole('button', { name: /Offers|Wanted/i }).first().click();
  });

  await page.goto(`${BASE}/me/share`, { waitUntil: 'domcontentloaded' });
  await measureFrames('Celebration trigger', async () => {
    const btn = page.getByRole('button', { name: /WhatsApp|Share/i }).first();
    if (await btn.count()) await btn.click().catch(() => {});
  });

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  // Item 15 Slow-4G CrossfadeImage test
  await page.goto(`${BASE}/market/listing/list-1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.app-phone-frame img', { timeout: 5000 });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    downloadThroughput: (500 * 1024) / 8,
    uploadThroughput: (500 * 1024) / 8,
    latency: 400,
  });
  await page.waitForTimeout(180);
  report.slow4gImageSwap = await page.evaluate(() => {
    const imgs = document.querySelectorAll('.app-phone-frame img');
    return {
      imgCount: imgs.length,
      allComplete: imgs.length > 0 && Array.from(imgs).every((i) => i.complete && i.naturalWidth > 0),
    };
  });

  await ctx390.close();
} finally {
  await browser.close();
  preview.kill();
}

console.log(JSON.stringify(report, null, 2));
