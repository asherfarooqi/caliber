/**
 * Generates the static link-preview images (1200×630) in public/og/:
 * one per lifter type + a default. /api/r points og:image at the sharer's type,
 * so a pasted result link unfurls as that type's card in iMessage/WhatsApp/X.
 *
 * Same look as the site ("black card"): warm black, bone type, a champagne
 * accent, the type's jewel-tone gradient block and its four-bar mark. Fonts
 * come from the bundled fontsource packages, so no network is needed.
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

const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(path.join(root, 'node_modules/@fontsource-variable', pkg, 'files', file)).toString('base64')}`;
const DISPLAY = font('funnel-display', 'funnel-display-latin-wght-normal.woff2');
const UI = font('hanken-grotesk', 'hanken-grotesk-latin-wght-normal.woff2');

const INK = '#09090A';
const BONE = '#F4F0E8';
const GOLD = '#C8A96A';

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

const shell = (body) => `<!doctype html><html><head><style>
@font-face{font-family:'D';src:url(${DISPLAY}) format('woff2');font-weight:100 900}
@font-face{font-family:'U';src:url(${UI}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:radial-gradient(70% 90% at 85% 10%,#1b1a18 0%,${INK} 60%);color:${BONE};font-family:'U',sans-serif;overflow:hidden}
.d{font-family:'D',sans-serif;font-weight:600;letter-spacing:-.045em}
.brand{font-size:44px;line-height:1;font-weight:700}
.brand i{font-style:normal;color:${GOLD}}
.eyebrow{font-size:18px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
</style></head><body>${body}</body></html>`;

// Name size: fit the longest word into the ~500px block (Funnel Display runs ~0.55em per glyph).
const fit = (name) => Math.min(112, Math.floor(500 / (Math.max(...name.split(' ').map((w) => w.length)) * 0.55)));

const typePage = (t) =>
  shell(`
<div style="display:flex;height:100%;padding:44px;gap:44px">
  <div style="flex:1.25;background:linear-gradient(150deg,${t.color},${t.deep});box-shadow:inset 0 1px 0 rgba(255,255,255,.18);color:${BONE};border-radius:30px;padding:40px 44px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <span class="eyebrow" style="opacity:.72">Lifter type</span>
      ${mark(t.signature, 56, 'rgba(244,240,232,.92)')}
    </div>
    <div>
      <div class="d" style="font-size:${fit(t.name)}px;line-height:1">${esc(t.name)}</div>
      <div style="font-size:30px;font-weight:500;margin-top:18px;opacity:.9">${esc(t.tagline)}</div>
    </div>
  </div>
  <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:12px 0 8px">
    <div class="d brand">caliber<i>.</i></div>
    <div>
      <div class="d" style="font-size:60px;line-height:1">What kind of lifter are you?</div>
      <div style="font-size:23px;color:#B9B4AB;margin-top:20px;line-height:1.4">Your type, your rank for your age and bodyweight, and a card to prove it.</div>
    </div>
    <div style="font-size:24px;font-weight:500;color:#B9B4AB">caliberlifts.app</div>
  </div>
</div>`);

const defaultPage = () =>
  shell(`
<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:56px 64px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <div class="d brand">caliber<i>.</i></div>
    <div style="font-size:24px;font-weight:500;color:#B9B4AB">caliberlifts.app</div>
  </div>
  <div class="d" style="font-size:104px;line-height:.98">What kind of<br>lifter are you?</div>
  <div style="display:flex;gap:10px">
    ${types
      .map(
        (t) =>
          `<div style="flex:1;height:92px;background:linear-gradient(150deg,${t.color},${t.deep});box-shadow:inset 0 1px 0 rgba(255,255,255,.16);border-radius:14px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:16px">${mark(t.signature, 40, 'rgba(244,240,232,.92)')}</div>`,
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
