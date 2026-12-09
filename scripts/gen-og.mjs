/**
 * Generates the static link-preview images (1200×630) in public/og/:
 * one per lifter type + a default. /api/r points og:image at the sharer's type,
 * so a pasted result link unfurls as that type's card in iMessage/WhatsApp/X.
 *
 * Same look as the site ("meet day"): platform black, chalk type, the type's
 * flat plate-colour block, its four-bar mark and the five-plate logo mark.
 * Fonts come from the bundled fontsource packages, so no network is needed.
 *
 * Run after changing archetype names/colours/taglines:
 *   node scripts/gen-og.mjs        (needs Playwright + Chromium available)
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// createRequire so a globally installed Playwright works too (NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Pull the archetype table out of the TS source without a TS toolchain.
const src = readFileSync(path.join(root, 'src/data/archetypes.ts'), 'utf8');
const types = [
  ...src.matchAll(
    /^  (\w+): \{\n    id: '\w+',\n    name: '([^']+)',[\s\S]*?tagline: '([^']+)',[\s\S]*?color: '(#[0-9A-Fa-f]{6})',\n    deep: '(#[0-9A-Fa-f]{6})',[\s\S]*?signature: \[([\d, ]+)\],/gm,
  ),
].map((m) => ({ id: m[1], name: m[2], tagline: m[3], color: m[4], deep: m[5], signature: m[6].split(',').map(Number) }));
if (types.length !== 10) throw new Error(`expected 10 archetypes, parsed ${types.length}`);

const font = (dir, file) =>
  `data:font/woff2;base64,${readFileSync(path.join(root, 'node_modules', dir, 'files', file)).toString('base64')}`;
const ARCHIVO = font('@fontsource-variable/archivo', 'archivo-latin-wdth-normal.woff2');
const MONO = font('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff2');

const BLACK = '#0C0C0C';
const CHALK = '#F2F1ED';
const PLATES = ['#D7262E', '#1D4FC4', '#F0C02F', '#1E8A4C', '#E9E8E3'];

/** Ink or white on a plate colour (same rule as brand.tsx onColor). */
const onColor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0545 ? '#FFFFFF' : BLACK;
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The four-bar mark (press, bench, squat, deadlift), as on the site. */
const mark = (sig, size, color) => {
  const gap = 2;
  const w = (24 - gap * (sig.length - 1)) / sig.length;
  const rects = sig
    .map((v, i) => {
      const h = Math.max(2, (Math.min(9, v) / 9) * 24);
      return `<rect x="${i * (w + gap)}" y="${24 - h}" width="${w}" height="${h}" rx="1" fill="${color}"/>`;
    })
    .join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${rects}</svg>`;
};

const plates = (h) => {
  const hs = [1, 1, 0.78, 0.6, 0.44];
  return `<span style="display:inline-flex;align-items:center;gap:${Math.round(h / 9)}px;height:${h}px">${PLATES.map(
    (c, i) => `<i style="display:block;width:${Math.round(h * 0.2)}px;height:${Math.round(h * hs[i])}px;background:${c};border-radius:1px"></i>`,
  ).join('')}</span>`;
};
const wordmark = (size) =>
  `<span style="display:inline-flex;align-items:center;gap:${Math.round(size * 0.38)}px">${plates(Math.round(size * 0.82))}<span class="c" style="font-size:${size}px;font-stretch:72%">Caliber</span></span>`;

const shell = (body) => `<!doctype html><html><head><style>
@font-face{font-family:'A';src:url(${ARCHIVO}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:'M';src:url(${MONO}) format('woff2');font-weight:500}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:${BLACK};color:${CHALK};font-family:'A',sans-serif;overflow:hidden}
.c{font-stretch:62%;font-weight:850;text-transform:uppercase;line-height:.88;letter-spacing:-.005em}
.m{font-family:'M',monospace;font-size:18px;letter-spacing:.06em;text-transform:uppercase}
</style></head><body>${body}</body></html>`;

// Name size: fit the longest word into the ~560px block (condensed caps ~0.44em per glyph).
const fit = (name) => Math.min(150, Math.floor(560 / (Math.max(...name.split(' ').map((w) => w.length)) * 0.46)));

const typePage = (t) =>
  shell(`
<div style="display:flex;height:100%">
  <div style="width:640px;background:${t.color};color:${onColor(t.color)};padding:44px 40px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <span class="m" style="opacity:.75">Lifter type</span>
      ${mark(t.signature, 56, 'currentColor')}
    </div>
    <div>
      <div class="c" style="font-size:${fit(t.name)}px">${esc(t.name)}</div>
      <div style="font-size:30px;font-weight:500;margin-top:20px">${esc(t.tagline)}</div>
    </div>
  </div>
  <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:48px 44px">
    ${wordmark(40)}
    <div>
      <div class="c" style="font-size:82px">What kind of lifter are you?</div>
      <div style="font-size:23px;color:#B0AFAA;margin-top:20px;line-height:1.4">Your type, your rank for your age and bodyweight, and a card to prove it.</div>
    </div>
    <div class="m" style="color:#B0AFAA">caliberlifts.app</div>
  </div>
</div>`);

const defaultPage = () =>
  shell(`
<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:52px 60px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    ${wordmark(44)}
    <div class="m" style="color:#B0AFAA">caliberlifts.app</div>
  </div>
  <div class="c" style="font-size:150px">What kind of<br>lifter are you?</div>
  <div style="display:flex;gap:4px">
    ${types
      .map(
        (t) =>
          `<div style="flex:1;height:84px;background:${t.color};color:${onColor(t.color)};display:flex;align-items:flex-end;justify-content:center;padding-bottom:14px">${mark(t.signature, 36, 'currentColor')}</div>`,
      )
      .join('')}
  </div>
</div>`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, name) => {
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'public/og', `${name}.jpg`), type: 'jpeg', quality: 88 });
  console.log('wrote', name);
};
for (const t of types) await shot(typePage(t), t.id);
await shot(defaultPage(), 'default');
await browser.close();
