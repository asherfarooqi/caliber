/**
 * Generates the static link-preview images (1200×630) in public/og/:
 * one per lifter type + a default. /api/r points og:image at the sharer's type,
 * so a pasted result link unfurls as that type's card in iMessage/WhatsApp/X.
 *
 * Run after changing archetype names/colors/taglines:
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
const types = [...src.matchAll(/^  (\w+): \{\n    id: '\w+',\n    name: '([^']+)',[\s\S]*?tagline: '([^']+)',[\s\S]*?color: '(#[0-9A-Fa-f]{6})',[\s\S]*?icon: '([^']+)',/gm)].map(
  (m) => ({ id: m[1], name: m[2], tagline: m[3], color: m[4], icon: m[5] }),
);
if (types.length !== 10) throw new Error(`expected 10 archetypes, parsed ${types.length}`);

const FONTS =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800;125,900&family=Space+Grotesk:wght@500;700&family=Space+Mono:wght@700&display=block';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const shell = (body, accent) => `<!doctype html><html><head><link rel="stylesheet" href="${FONTS}">
<style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#0e0f12;color:#f5f6f8;font-family:'Space Grotesk',sans-serif;overflow:hidden;position:relative}
.d{font-family:'Archivo',sans-serif;font-stretch:125%}
.m{font-family:'Space Mono',monospace}
.bar{position:absolute;top:0;left:0;right:0;height:10px;background:${accent}}
.glow{position:absolute;inset:0;background:radial-gradient(70% 90% at 78% 40%, ${accent}2e, transparent 65%)}
.wrap{position:relative;height:100%;padding:70px 80px;display:flex;flex-direction:column;justify-content:space-between}
.brand{font-size:40px;font-weight:900;letter-spacing:-0.02em}
.brand i{font-style:normal;color:#ff7a2e}
.foot{display:flex;justify-content:space-between;align-items:baseline;border-top:2px solid #2a2d33;padding-top:26px}
.q{font-size:32px;font-weight:700}
.url{font-size:28px;color:#ff7a2e;font-weight:800}
</style></head><body><div class="bar"></div><div class="glow"></div><div class="wrap">${body}</div></body></html>`;

// Size the headline to its longest word so nothing clips (~0.86em per glyph).
const fit = (name) => Math.min(112, Math.floor(900 / (Math.max(...name.split(' ').map((w) => w.length)) * 0.86)));

const typePage = (t) =>
  shell(
    `<div class="d brand">CALIBER<i>.</i></div>
<div>
  <div class="m" style="font-size:22px;letter-spacing:.3em;color:#9ca3ae;text-transform:uppercase">Lifter type</div>
  <div class="d" style="display:flex;align-items:center;gap:28px;margin-top:14px">
    <span style="font-family:system-ui;font-size:92px;color:${t.color}">${t.icon}</span>
    <span style="font-size:${fit(t.name)}px;font-weight:900;line-height:.92;letter-spacing:-.03em;text-transform:uppercase;color:${t.color}">${esc(t.name)}</span>
  </div>
  <div class="d" style="font-size:40px;font-weight:800;margin-top:22px">${esc(t.tagline)}</div>
</div>
<div class="foot"><span class="q">What kind of lifter are you?</span><span class="d url">caliberlifts.app</span></div>`,
    t.color,
  );

const defaultPage = () =>
  shell(
    `<div class="d brand">CALIBER<i>.</i></div>
<div>
  <div class="d" style="font-size:92px;font-weight:900;line-height:.98;letter-spacing:-.03em">What kind of<br>lifter are you?</div>
  <div style="display:flex;flex-wrap:wrap;gap:12px 26px;margin-top:30px;max-width:1040px">
    ${types.map((t) => `<span class="d" style="font-size:24px;font-weight:800;color:${t.color}">${t.icon} ${esc(t.name)}</span>`).join('')}
  </div>
</div>
<div class="foot"><span class="q">Your type, your rank, your card. Free.</span><span class="d url">caliberlifts.app</span></div>`,
    '#ff7a2e',
  );

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, name) => {
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'public/og', `${name}.jpg`), type: 'jpeg', quality: 86 });
  console.log('wrote', name);
};
for (const t of types) await shot(typePage(t), t.id);
await shot(defaultPage(), 'default');
await browser.close();
