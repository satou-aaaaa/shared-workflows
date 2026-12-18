// 見やすさの検査（template/qa/a11y.mjs）の「字間 0.12em」が、読みやすい文字の設定（a11y.html の !important）に負けず、本当に効くかを確かめる
// （Selftest から呼ぶ。Claude は使わない）。#385・nanban-soudan #1 / hiraku-tojiru #1 / gairai-miwake #1 / kaji-mamoru #1 の CodeRabbit。
//   使い方: node scripts/check-a11y-spacing.mjs   （Playwright か playwright-core と Chromium が要る。CHROME_PATH があればそれを使う）
// 見ること: a11y.mjs の SPACING を読みやすい文字（html.a11y-read）の画面に入れたとき、p・li・[data-a11y-say] の実際の字間が 0.12em 以上になる。
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let pw;
for (const m of ['playwright-core', 'playwright']) { try { pw = require(m); break; } catch { /* 次 */ } }
if (!pw) { console.error('✗ playwright か playwright-core が要る'); process.exit(2); }
const qa = readFileSync('template/qa/a11y.mjs', 'utf8');
const m = qa.match(/^const SPACING = "((?:[^"\\]|\\.)*)";/m);
if (!m) { console.error('✗ template/qa/a11y.mjs に const SPACING = "…"; の行が無い'); process.exit(1); }
const SPACING = JSON.parse(`"${m[1]}"`);
const block = readFileSync('template/a11y/a11y.html', 'utf8');
const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>t</title>${block}</head><body><h1>見本</h1><p id="p">ふつうの文</p><ul><li id="li">箇条書き</li></ul><div id="say" data-a11y-say>読み上げる文</div></body></html>`;
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH || process.env.CHROMIUM_PATH || undefined });
const ctx = await browser.newContext();
await ctx.route('https://a11y.test/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
await ctx.addInitScript(() => { localStorage.setItem('a11y-v1', JSON.stringify({ read: true })); });
const page = await ctx.newPage();
await page.goto('https://a11y.test/');
await page.waitForFunction(() => document.documentElement.classList.contains('a11y-read'));
await page.addStyleTag({ content: SPACING });
const got = await page.evaluate(() => ['p', 'li', 'say'].map((id) => { const e = document.getElementById(id); const cs = getComputedStyle(e); return [id, parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize)]; }));
await browser.close();
const bad = got.filter(([, em]) => !(em >= 0.12 - 0.001));
for (const [id, em] of got) console.log(`${em >= 0.119 ? '✓' : '✗'} #${id} の字間 ${em.toFixed(3)}em（0.12em 以上が要る）`);
if (bad.length) { console.error('✗ 検査用の字間が読みやすい文字の設定に負けている（検査が 0.04em で測ってしまう）'); process.exit(1); }
