// ひな形（template/）の共通部品を、ゲームのフォルダへ写す（Claude は使わない。どの AI でも人でも使える）。
// 使い方: node scripts/sync-template.mjs <ゲームのフォルダ> [...]          写す（ゲームごとの所は残す）
//         node scripts/sync-template.mjs --check <ゲームのフォルダ> [...]  写さずに、ひな形とちがう所を出す（ちがえば 1 で終わる）
//         node scripts/sync-template.mjs --check --only=transfer.js,sw.js <ゲームのフォルダ>  そのファイルだけを見る
// 写すもの（ゲームにすでにあるものだけ。無いものは足さない。足すのは routines/game-dev.md の手順で）:
//   transfer.js・depth.js・qa/a11y.mjs・qa/transfer-check.mjs・qa/sw-check.mjs・qa/depth-check.mjs …… そのまま写す（depth.js は 2026-11-11 から。入れたゲームだけ）
//   index.html の <!-- a11y:begin -->〜<!-- a11y:end --> …… その間だけ写す
//   index.html の <!-- store:begin -->〜<!-- store:end --> …… template/store/store.js を <script> に包んで写す（保存の読み直しの共通部品。2026-11-17 から）
//   index.html の <!-- core:begin -->〜<!-- core:end --> …… template/core/core.js を <script> に包んで写す（小さな関数と、はじめての案内の吹き出し。2026-11-21 から）
//   index.html の画面を描く関数 …… 「戻る」でホームへ戻る Core.screens.mark を足す（migrateBack。2026-11-23 から）
//   index.html・data.js の part:<名前>:begin〜end …… template/parts/ の関数を写す（1字も同じ関数には印を付ける。migrateParts。2026-11-27 から）
//   index.html の SNS への共有 …… 結果の共有を Core.share.wire に・「引き継ぎ」の隣に「共有」の入口を足す（migrateShare。2026-11-27 から）
//            感想フォームの入口が無ければ「感想・質問を送る」も足す。OGP が無ければ icon-512.png で足す（migrateOgp）
//   sw.js …… ひな形を写し、// game:begin〜// game:end の間（CACHE・SHELL）はゲームのものを残す。
//            まだ枠の無い古い sw.js からは const CACHE と const SHELL の行を拾って枠に入れる
//   scripts/setup.sh …… ひな形を写し、npm_dir= と next= の行はゲームのものを残す
//   qa/run.mjs …… 押せる所の高さ・幅を丸めずに 44 とくらべる所だけを Math.round(…) < 44 に書きかえる（ほかは変えない。2026-11-17 から。
//            動きの途中で 43.98px と測れてときどき落ちる。incidents/2026-11-17-qa-44px-subpixel.md）
//            時計を止めていない QA は、どの context も始めに決めた今日の昼で時計を止める（pinClock）。「今日」を SHIFT 日ずらす QA は、ずらした今日の昼に止める（pinShift）
//            （23:59 に始まる QA が途中で0時をまたぐと、始めに覚えた TODAY とページの今日が1日ずれて落ちた。2026-12-23 から。incidents/2026-12-23-qa-midnight-pin.md）
//   .github/workflows/{qa,setup-check,link-check,ci-failure-issue}.yml …… jobs: から下（呼び出しと設定値）がひな形と同じときだけ写す
//            （きっかけ・権限・concurrency だけを直す。設定値を変えているゲームは手で。.github/ を変える PR は自動マージされないので手でマージ）
// 写す前に、手元の shared-workflows のひな形が origin/main より古くないかを見る（古ければ止める。2026-11-17 二重に配るおそれ。
//   incidents/2026-11-17-template-sync-from-stale-copy.md）。--check では見ない。見られない（git・ネットが無い）ときは知らせて続ける。
//   わざと古いひな形で写すときだけ SYNC_ALLOW_STALE=1。
// きっかけ: 2026-11-07 sw.js が28本で28通りになり、同じ直しを1本ずつ手で入れていた（incidents/2026-11-07-template-copies-drift.md）。
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { roundSizes, pinClock, pinShift } from './game-patterns.mjs';
import { rotate as hardRotate, rotateQa, rotateAgents, fromOf } from './hard-rotate.mjs';
import { LEGACY_LOADS } from './store-legacy.mjs';

const T = join(dirname(fileURLToPath(import.meta.url)), '..', 'template');
const tpl = (p) => readFileSync(join(T, p), 'utf8');

const REGION = /\/\/ game:begin\n[\s\S]*?\/\/ game:end\n/;
const A11Y = /<!-- a11y:begin[\s\S]*?<!-- a11y:end -->/;
export const STORE = /<!-- store:begin[\s\S]*?<!-- store:end -->/;
// index.html に写す保存の共通部品のかたまり（ファイルを足さないので、sw.js の SHELL も電波の無いときの動きも変わらない）
export const storeBlock = () => `<!-- store:begin（template/store/store.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す） -->\n<script id="game-store">\n${tpl('store/store.js')}</script>\n<!-- store:end -->`;

export const CORE = /<!-- core:begin[\s\S]*?<!-- core:end -->/;
// index.html に写す game-core のかたまり（window.Core。ゲームの script より前、<head> の中に置く）
export const coreBlock = () => `<!-- core:begin（template/core/core.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す） -->\n<script id="game-core">\n${tpl('core/core.js')}</script>\n<!-- core:end -->`;

// 試し（2026-12-01 satou さん「5本で試す」）：scripts/core-remote.txt に書いたゲームは、game-core を index.html に写さず、
// 同じサイトの1か所（satou-aaaaa/game-core の Pages。https://satou-aaaaa.github.io/game-core/core.js）から読む。
// core.js を直しても、写しの PR は game-core の1本だけで済む（全ゲームに1本ずつ出すと、1本で約10ジョブが動いて同時実行の枠が埋まる。
// incidents/2026-12-01-ci-queue-template-sync.md）。同じサイトなので CSP の script-src 'self' のまま読める。
// 電波の無いときも開けるよう、sw.js の SHELL にも足す（withCoreShell）。一覧から外せば、次の写しで元の写す形に戻る。
export const CORE_SRC = '../game-core/core.js';
export const coreRemoteBlock = () => `<!-- core:begin（共通部品 game-core を ${CORE_SRC} から読む。中身は satou-aaaaa/game-core の core.js＝shared-workflows の template/core/core.js。ここでは直さない。node scripts/sync-template.mjs で写す） -->\n<script id="game-core" src="${CORE_SRC}"></script>\n<!-- core:end -->`;
export const CORE_REMOTE_FILE = join(dirname(fileURLToPath(import.meta.url)), 'core-remote.txt');
export const coreRemoteList = () => (existsSync(CORE_REMOTE_FILE) ? readFileSync(CORE_REMOTE_FILE, 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean) : []);
export const isCoreRemote = (dir) => coreRemoteList().includes(basename(resolve(dir)));
// sw.js の SHELL に ../game-core/core.js を足す（on）・外す（!on）。./index.html のすぐあと。何度かけても同じ
export function withCoreShell(sw, on) {
  const item = /,\s*(["'])\.\.\/game-core\/core\.js\1/;
  const shell = sw.match(/^const SHELL\s*=\s*\[[^\]]*\]/m);
  if (!shell) return sw;
  const has = item.test(shell[0]);
  if (on === has) return sw;
  const next = on ? shell[0].replace(/(["'])\.\/index\.html\1/, (m, q) => `${m}, ${q}${CORE_SRC}${q}`) : shell[0].replace(item, '');
  return sw.replace(shell[0], () => next);
}

// game-core に切り替える（2026-11-22。何度かけても同じ）。どのゲームでも同じ形の所だけを、決まった文字どおりに替える（形のちがう所は触らない）:
//   - <head> の終わりに game-core のかたまりを足す（ゲームの script より前に window.Core ができる）
//   - 手で写した小さな関数の、不具合のある古い形（incidents/2026-11-21-hand-copied-helpers-drift.md。scripts/game-patterns.mjs の core:*）を Core.* にする
//   - 「感想を送る」（FEEDBACK のリンク・遊び方の窓の fb2）を、全ゲームで1つの Googleフォームの事前入力リンクにする（data-feedback。押したその時に作る）
// はじめての案内（練習1問の吹き出し）はゲームごとに問題の作り方がちがうので、ここでは入れない（ゲームごとの PR で。routines/game-dev-detail.md）
export const CORE_SWAPS = [
  ['const num = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0);', 'const num = Core.num; // 共通部品 game-core（配列・true を数にしない #410）'],
  ['const buzz = (n = 12) => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };', 'const buzz = Core.buzz; // 共通部品 game-core（「動きを減らす」では震わせない）'],
  ['const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");', 'const esc = Core.esc; // 共通部品 game-core（" と \' も変える。属性の中でも切れない）'],
  ['function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }', 'function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("aria-hidden", "true"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); Core.say(t); } // 読み上げにも届ける（共通部品 game-core）'],
  // 日付の小さな関数（どのゲームでも同じ文字。ひとつにまとめて直す所を1か所にする。2026-11-22 satou さん「画面の共通部品」）
  ['const ymOf = (k) => k.slice(0, 7);', 'const ymOf = Core.ymOf;'],
  ['const ymAdd = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };', 'const ymAdd = Core.ymAdd;'],
  ['const ymAdd = (ym, n) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);', 'const ymAdd = Core.ymAdd;'],
  ['const prevDay = (k) => new Date(Date.parse(k) - 864e5).toISOString().slice(0, 10);', 'const prevDay = Core.prevDay;'],
  ['const md = (k) => `${+k.slice(5, 7)}/${+k.slice(8, 10)}`;', 'const md = Core.md;'],
  ['const dayNo = (k) => Math.round((Date.parse(k) - Date.parse(EPOCH)) / 864e5) + 1;', 'const dayNo = (k) => Core.dayNo(k, EPOCH);'],
  ['function streak(days) { let k = todayKey(), n = 0; if (!days[k]) k = prevDay(k); while (days[k]) { n++; k = prevDay(k); } return n; }', 'function streak(days) { return Core.streak(days); } // 続けて遊んだ日数（共通部品 game-core。壊れた記録・constructor などの名前を日に数えない）'],
];
// 2026-11-27 Core にあるのに、ゲームが手で写したまま持っていた小部品を Core.* にする（satou さん「共通化されていないパーツ」。
//   210本を数えると、Core.toast・Core.untilNext を使うゲームは0本、buzz は13通り・esc は7通り・num は16通りに分かれていた）。
//   決まった形（行のあとの // の説明は形が多いので、あってもなくてもよい）の行だけを1行ごと替える。形のちがう行（長さ・読み上げのちがう toast など）は触らない
const tailNote = '(?: *//[^\\n]*)?';
const lineOf = (code) => new RegExp(`^([ \\t]*)${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${tailNote}$`, 'gm');
const NUM_OLD = [
  'const num = (v) => { if (typeof v !== "number" && typeof v !== "string") return 0; const n = +v; return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0; };',
  'const num = (v) => ((typeof v === "number" || typeof v === "string") && Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0);',
  'const num = (v) => { const x = typeof v === "number" || typeof v === "string" ? +v : NaN; return Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0; };',
  'const num = (v) => (typeof v === "number" || typeof v === "string") && Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0;',
];
const ESC_OLD = [
  'const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");',
  'const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");',
  'const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");',
];
const BUZZ_OLD = [
  'const buzz = (n = 12) => { try { if (!(window.A11y && A11y.on("calm"))) navigator.vibrate && navigator.vibrate(n); } catch (e) {} };',
  'const buzz = (n = 12) => { try { if (!document.documentElement.classList.contains("a11y-calm")) navigator.vibrate && navigator.vibrate(n); } catch (e) {} };',
  'const buzz = (n = 12) => { try { if (!(window.A11y && A11y.on && A11y.on("calm")) && navigator.vibrate) navigator.vibrate(n); } catch (e) {} };',
  'const buzz = (n = 12) => { if (calm()) return; try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };',
  'const buzz = (n = 12) => { try { navigator.vibrate && !document.documentElement.classList.contains("a11y-calm") && navigator.vibrate(n); } catch (e) {} };',
  'const buzz = () => { if (calm()) return; try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };',
];
const TOAST_OLD = [
  'function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2000); }',
  'function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }',
  'function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("aria-hidden", "true"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); Core.say(t); }',
];
const UNTIL_OLD = [
  'function untilNext() { const n = jstNow(), ms = 864e5 - (n.getTime() % 864e5); return `${Math.floor(ms / 36e5)}時間${Math.floor((ms % 36e5) / 6e4)}分`; }',
  'function untilNext() { const n = jstNow(), ms = 864e5 - (n.getTime() % 864e5); const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4); return `${h}時間${m}分`; }',
];
export const CORE_LINES = [
  ...NUM_OLD.map((c) => [c, 'const num = Core.num; // 共通部品 game-core（配列・true を数にしない #410）']),
  ...ESC_OLD.map((c) => [c, 'const esc = Core.esc; // 共通部品 game-core（" と \' も変える。属性の中でも切れない）']),
  ...BUZZ_OLD.map((c) => [c, 'const buzz = Core.buzz; // 共通部品 game-core（「動きを減らす」では震わせない）']),
  ...TOAST_OLD.map((c) => [c, 'function toast(t) { Core.toast(t); } // 知らせの帯（共通部品 game-core。読み上げにも届け、重ねて出さない）']),
  ...UNTIL_OLD.map((c) => [c, 'function untilNext() { return Core.untilNext(); } // 次の回までの時間（共通部品 game-core）']),
];
// 2026-11-27 Ko-fi 応援の一文を Core.kofi に、フッターの応援先を Core.KOFI にする（201本が手で写し、文言が分かれていた。incidents/2026-11-27-kofi-line-hand-copied.md）
const KOFI_LINE = /\$\{showKofi \? `<p class="note(?: kofi)?">([^、<`]{1,12})、<a href="https:\/\/ko-fi\.com\/satouaaaaa" target="_blank" rel="noopener">Ko-fi でコーヒー1杯の応援<\/a>をもらえると、([^<`"]{1,30}?)の励みになります（任意・遊ぶのはずっと無料）。<\/p>` : ""\}/g;
const KOFI_FOOT = '<a href="https://ko-fi.com/satouaaaaa" target="_blank" rel="noopener">Ko-fi で応援</a></footer>`';
const swapKofi = (t) => t.replace(KOFI_LINE, (m, lead, what) => `\${showKofi ? Core.kofi(${JSON.stringify(lead)}, ${JSON.stringify(what)}) : ""}`).split(KOFI_FOOT).join('<a href="${Core.KOFI}" target="_blank" rel="noopener">Ko-fi で応援</a></footer>`');
const swapLines = (t) => CORE_LINES.reduce((x, [a, b]) => x.replace(lineOf(a), (m, sp) => sp + b), t);
// ゲームの QA が /…/.test(html) で手写しの行（buzz など）をそのまま見ているときは、その行を Core.* に替えない（替えると QA が落ちて配布が止まる。
// 2026-11-27 todofuken-relay の「動きを減らす」の検査。incidents/2026-11-27-help-button-pushed-content.md）
export const keepQaLines = (old, next, qa) => {
  if (!qa) return next;
  const res = [...qa.matchAll(/\/((?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+)\/([a-z]*)\.test\(html\)/g)]
    .map((m) => { try { return new RegExp(m[1], m[2].replace('g', '')); } catch { return null; } }).filter(Boolean);
  let out = next;
  for (const re of res) {
    if (!re.test(old) || re.test(out)) continue;
    for (const [a, b] of CORE_LINES) {
      if (!re.test(a)) continue;
      for (const m of old.matchAll(lineOf(a))) { const line = m[1] + b; const i = out.indexOf(line); if (i >= 0) out = out.slice(0, i) + m[0] + out.slice(i + line.length); }
    }
  }
  return out;
};
export function migrateCore(html) {
  if (!/<\/head>/i.test(html) || !/<script/i.test(html)) return html;
  let next = html;
  // 置き場所：見やすさの設定・保存の共通部品のすぐあと（transfer.js・depth.js・</head> の並びを見る QA を崩さない）。無ければ </head> の前
  if (!CORE.test(next)) {
    const ends = ['<!-- store:end -->', '<!-- a11y:end -->'].map((m) => [m, next.indexOf(m)]).filter(([, i]) => i >= 0 && i < next.search(/<\/head>/i));
    if (ends.length) { const [m, i] = ends.sort((x, y) => y[1] - x[1])[0]; next = `${next.slice(0, i + m.length)}\n${coreBlock()}${next.slice(i + m.length)}`; }
    else next = next.replace(/<\/head>/i, () => `${coreBlock()}\n</head>`);
  }
  // 替えるのはゲームの文字だけ（共通部品のかたまりの中には同じ形の関数があるので触らない）
  const parts = next.split(/(<!-- (?:core|store|a11y):begin[\s\S]*?<!-- (?:core|store|a11y):end -->)/);
  next = parts.map((x, i) => (i % 2 ? x : swapKofi(swapLines(CORE_SWAPS.reduce((t, [a, b]) => t.split(a).join(b), x))))).join('');
  next = next.split('href="${FEEDBACK}" target="_blank" rel="noopener"').join('href="${FEEDBACK}" data-feedback="fun" target="_blank" rel="noopener"');
  next = next.split('<a id="fb2" target="_blank" rel="noopener">').join('<a id="fb2" target="_blank" rel="noopener" data-feedback="fun">');
  if (!/Core\.bindFeedback\(/.test(next.replace(CORE, ''))) {
    next = next.replace(/^(\s*)(const FEEDBACK\s*=\s*["'][^"'\n]*["'];)[^\n]*$/m, (m, sp) => `${m}\n${sp}if (window.Core) Core.bindFeedback({}); // 「感想を送る」は全ゲームで1つの Googleフォームへ（ゲーム名・版などを事前入力。GitHub のアカウントが無くても送れる）`);
  }
  return next;
}

// はじめての人に、長い「遊び方」の窓でなく、点数に入らない練習の1問と吹き出し（Core.coach）を出す（2026-11-22 satou さん「全ゲームで」）。
// ひな形からできたゲームの形（home() の `if (!s.tut) openHow();`・startRun(mode, opt)・play()・.verdict・#next）にだけ足す。形がちがうゲームは手で。
// 足すのは first-play:begin〜end の印のあいだだけ。2回かけても同じ（印があれば中身を今のひな形に替える）
export const FIRST_PLAY = /\/\/ first-play:begin[\s\S]*?\/\/ first-play:end\n?/;
const FIRST_AREAS = ['choices', 'chs', 'cards', 'board', 'tiles', 'tray', 'hand', 'pick', 'slots', 'map', 'chart', 'card', 'cands', 'inp', 'ans', 'q'];
// 練習の入り口：practiceMenu() の中で startRun("p", …) を呼ぶボタンの選び方（いちばん上＝いちばんやさしい段を押す）
export const firstPick = (html) => { const i = html.indexOf('\nfunction practiceMenu('); const b = i >= 0 && html.slice(i, i + 4000).match(/querySelectorAll\("([^"]+)"\)\.forEach\(\(b\) => \(b\.onclick = \(\) => startRun\("p"/); return b ? b[1] : null; };
export function firstPlayBlock(html) {
  const pick = firstPick(html);
  const area = FIRST_AREAS.find((id) => new RegExp(`id=\\\\?["']${id}\\\\?["']`).test(html));
  // 付ける所は、はじめの問題の画面で「見えている」ものを、問題の所・題・画面の上の順に選ぶ（問題の所があとから描かれる・題の無い画面もある。2026-11-22 地図記号よみ・お札のひみつ・部首たし算）
  // 題より先に「🔊 読む」で読む所（data-a11y-say＝その画面の問題・お題）を見る。題に付けると吹き出しがすぐ下の読む所を隠す
  // （2026-11-29 おつかいメモ：覚えるメモが吹き出しの下になった。incidents/2026-11-29-first-coach-covers-memo.md）
  const sels = [...(area ? [`#${area}`] : []), '#app [data-a11y-say]', '#app h1', '#app header', '#app'];
  const playArg = /\nfunction play\(key\)/.test(html) ? '"p"' : ''; // play(key) の形は、練習の回の名前を渡す（暑さ指数よみ など）
  return `// first-play:begin（shared-workflows の scripts/sync-template.mjs が足した。直すときはひな形を直す）
// はじめての人：長い「遊び方」の窓を出さず、点数に入らない練習の1問を遊びながら、吹き出しで一言ずつ教える（game-core の Core.coach）。
// 「見た」は始めたその場で残す（途中でやめても、次からはふつうに始まる。くわしい遊び方はいつでもいちばん下の「遊び方」から）
const FIRST_STEPS = [
  { sel: ${JSON.stringify(sels[0])}, button: "やってみる", text: "はじめての方へ：まずは点数に入らない練習の1問です。くわしい遊び方は、いちばん下の「遊び方」にあります。" },
  { sel: "#next", wait: ".verdict", text: "できました。わけを読んだら、ここを押して進みます。" },
];
function firstPlay() {
  save((s) => { s.tut = true; });
  // 練習の入り口を開いて、いちばん上（いちばんやさしい）を押す。無ければ前の形（遊び方の窓）にもどす
  practiceMenu();
  const b = document.querySelector(${JSON.stringify(pick)});
  if (!window.Core || !Core.coach || !b) { home(); return openHow(); }
  b.click();
  // 練習は1問だけにする（数を減らしてから描き直す）。問題の数を決めているゲーム（読み直しで数のちがう回を捨てる）は、元の数のまま
  const keep = JSON.stringify((load().runs || {}).p || null);
  save((s) => { const r = s.runs && s.runs.p; if (r && Array.isArray(r.list)) r.list = r.list.slice(0, 1); });
  if (keep !== "null" && !(load().runs || {}).p) save((s) => { s.runs.p = JSON.parse(keep); });
  play(${playArg});
  const seen = (q) => { const e = document.querySelector(q); return !!e && e.getBoundingClientRect().height > 0; };
  FIRST_STEPS[0].sel = ${JSON.stringify(sels)}.find(seen) || "#app";
  // 案内を閉じた（Esc も）ら、1問の練習の途中経過を残さずにホームのいちばん上へ（ふだんの練習の「続きから」を出さない）
  Core.coach.start(FIRST_STEPS, { home, onEnd: (done) => { if (done === false) { save((s) => { const r = s.runs && s.runs.p; if (r && !(r.res || []).length) delete s.runs.p; }); home(); scrollTo(0, 0); } } });
}
// first-play:end
`;
}
// 練習の入り口が無い・形のちがうゲーム：遊び方の窓は出さず、ホームのはじめに押すボタンへ吹き出しを1つ付ける
// （チュートリアルがあればそこ・今日の問題・ホームの大きいボタンの順）
export function firstTipBlock(html) {
  const id = ['go-tut', 'go-d'].find((x) => new RegExp(`id=\\\\?["']${x}\\\\?["']`).test(html));
  const sel = id ? `#${id}` : '#app button.main';
  return `// first-play:begin（shared-workflows の scripts/sync-template.mjs が足した。直すときはひな形を直す）
// はじめての人：長い「遊び方」の窓を出さず、はじめに押す所へ吹き出しを1つだけ出す（game-core の Core.coach）。
// 「見た」は出したその場で残す（くわしい遊び方はいつでもいちばん下の「遊び方」から）
const FIRST_STEPS = [
  { sel: "${sel}", text: "はじめての方へ：まずはここを押して、遊びながら覚えましょう。くわしい遊び方は、いちばん下の「遊び方」にあります。" },
];
function firstPlay() {
  save((s) => { s.tut = true; });
  if (!window.Core || !Core.coach || !document.querySelector(FIRST_STEPS[0].sel)) return openHow();
  Core.coach.start(FIRST_STEPS, { home });
}
// first-play:end
`;
}
const FIRST_OPEN = /if \(!s\.tut(?: && !\$\("howto"\)\.open)?\) openHow\(\);/;
const playable = (html) => html.includes('\nfunction startRun(mode, opt) {') && firstPick(html) && /if \(!s\.tut\) openHow\(\);/.test(html) && /\nfunction play\(/.test(html) && /class=\\?"verdict/.test(html) && /id=\\?"next/.test(html);
export function migrateFirstPlay(html) {
  if (FIRST_PLAY.test(html)) { const rest = html.replace(FIRST_PLAY, ''); return html.replace(FIRST_PLAY, () => (/const FIRST_STEPS = \[\n  \{ sel: "[^"]*", button:/.test(html.match(FIRST_PLAY)[0]) ? firstPlayBlock(rest) : firstTipBlock(rest))); }
  if (/function firstPlay\(/.test(html)) return html; // 手で作ったはじめての練習がある（震度よみ など）
  if (!FIRST_OPEN.test(html) || !/\nfunction home\(\)/.test(html)) return html;
  if (playable(html)) {
    const at = html.indexOf('\nfunction startRun(mode, opt) {');
    return `${html.slice(0, at + 1)}${firstPlayBlock(html)}${html.slice(at + 1)}`.replace(FIRST_OPEN, 'if (!s.tut) firstPlay();');
  }
  // 吹き出しだけの形は home() の前に足す
  const at = html.indexOf('\nfunction home()');
  return `${html.slice(0, at + 1)}${firstTipBlock(html)}${html.slice(at + 1)}`.replace(FIRST_OPEN, 'if (!s.tut) firstPlay();');
}

// QA の「はじめて開くと遊び方が出る」前提の所を、はじめての練習の形に替える（migrateFirstPlay を足したゲームだけ）
// 「わかった」で閉じていた所は firstClose(p)：遊び方が開いていれば閉じ、吹き出しが出ていれば案内をやめてホームへ戻る（前と同じホームから測る）
// 吹き出しは、描かれる前でも始まっていれば止める。止めたらページの上へ戻す（練習でスクロールした位置のままホームを描くと、下の「遊び方」が見やすさのボタンの下に来て押せなかった。2026-11-22 CI の切符10・詐欺みぬき）
export const FIRST_CLOSE_OLD = 'const firstClose = async (q) => { if (await q.locator("#howto[open]").count()) await q.click("#howto-ok"); if (await q.locator("#core-coach").count()) { await q.evaluate(() => Core.coach.leave()); await q.waitForTimeout(100); } }; // はじめての練習の吹き出しをやめてホームへ（sync-template の migrateFirstQa が足した）';
export const FIRST_CLOSE = 'const firstClose = async (q) => { if (await q.locator("#howto[open]").count()) await q.click("#howto-ok"); if (await q.evaluate(() => !!(window.Core && Core.coach && Core.coach.active()))) { await q.evaluate(() => { Core.coach.leave(); scrollTo(0, 0); }); await q.waitForTimeout(100); } }; // はじめての練習の吹き出しをやめてホームへ（sync-template の migrateFirstQa が足した）';
// 吹き出しは「ある」でなく「見えている」で確かめる（吹き出しの所が無いと、隠れたまま残ってホームに戻る。2026-11-22 地図記号よみ・お札のひみつ）
const COACH_SEEN = '.locator("#core-coach").waitFor({ timeout: 3000 }).then(() => true, () => false)';
export const firstVisible = (qa) => qa
  .split('.locator("#core-coach").count() === 1').join(COACH_SEEN)
  .split('!!document.getElementById("core-coach")').join('!!document.querySelector("#core-coach:not([hidden])")')
  .replace(/([A-Za-z_$][\w$]*)\.isVisible\("#core-coach"\)/g, `$1${COACH_SEEN}`);
// あとから足した書き換え（前に写したゲームの QA にも、次の写しでかける。どれも2回かけても同じ）
function firstLate(qa) {
  const P = '([A-Za-z_$][\\w$]*)';
  return qa
    .split(FIRST_CLOSE_OLD).join(FIRST_CLOSE)
    // 遊び方を開き直す所は、下の「遊び方」を押さずに openHow() で開く（狭い画面でホームが短いと、見やすさのボタンの下に来て押せない。2026-11-22 CI の詐欺みぬき）
    .replace(new RegExp(`await firstClose\\(${P}\\)\\.then\\(\\(\\) => \\1\\.click\\("#f-how"\\)\\);`, 'g'), 'await firstClose($1).then(() => $1.evaluate(() => openHow()));')
    // はじめて開いた日のホームのボタンを数える所（上級ははじめての日から押せる など）：はじめての練習をやめてホームで数える
    .replace(new RegExp(`^(?<!await firstClose\\(\\w+\\);\\n)(\\s*)(check\\([^\\n]*はじめて[^\\n]*?\\(?await ${P}\\.locator\\("#go-)`, 'gm'), (m, sp, rest, v) => `${sp}await firstClose(${v});\n${sp}${rest}`)
    // はじめて開いて遊び方が出ていたかを was に取る所は、吹き出しが出ていたかに替える（Esc で案内をやめても「見た」は残る）
    .replace(new RegExp(`const was = await ${P}\\.locator\\("#howto\\[open\\]"\\)\\.count\\(\\);`, 'g'), 'const was = await $1.locator("#core-coach").count();')
    .replace(new RegExp(`check\\("(?:はじめて|初めて)開くと遊び方が出る([^"]*)", await ${P}\\.evaluate\\(\\(\\) => document\\.getElementById\\("howto"\\)\\.open\\)`, 'g'), (m, tail, v) => `check("はじめて開くと、遊び方の窓でなく吹き出しが出る${tail}", await ${v}.evaluate(() => !document.getElementById("howto").open && !!document.getElementById("core-coach"))`)
    .replace(new RegExp(`check\\("(?:はじめて|初めて)開くと遊び方が出る([^"]*)", await ${P}\\.isVisible\\("#howto"\\)`, 'g'), (m, tail, v) => `check("はじめて開くと、遊び方の窓でなく吹き出しが出る${tail}", !(await ${v}.isVisible("#howto")) && await ${v}.isVisible("#core-coach")`)
    // 「遊び方ははじめてだけ出て…」の形：はじめに測る shown を、窓でなく吹き出しが出ているかに替える
    .replace(new RegExp(`const shown = await ${P}\\.evaluate\\(\\(\\) => document\\.getElementById\\("howto"\\)\\.open\\);`, 'g'), (m, v) => `const shown = await ${v}.evaluate(() => !document.getElementById("howto").open && !!document.getElementById("core-coach"));`)
    // 開いたときの遊び方の窓を測る所（「わかった」が見える など）は、先に吹き出しをやめて遊び方を開く
    .replace(new RegExp(`^(?<!firstClose\\(\\w+\\)\\.then\\(\\(\\) => \\w+\\.evaluate\\(\\(\\) => openHow\\(\\)\\)\\);\n)(\\s*)(check\\([^\\n]*await ${P}\\.evaluate\\(\\(\\) => document\\.activeElement && document\\.activeElement\\.id === "howto-ok")`, 'gm'), (m, sp, rest, v) => `${sp}await firstClose(${v}).then(() => ${v}.evaluate(() => openHow()));\n${sp}${rest}`)
    // はじめて開いて遊び方の窓を待つ所は、吹き出しを待つ（Esc で閉じる・「見た」が残る、はそのまま確かめられる）
    .replace(new RegExp(`${P}\\.waitForSelector\\("#howto\\[open\\]"\\)`, 'g'), '$1.waitForSelector("#core-coach")')
    // 遊び方の窓の Esc（cancel）で「見た」を残す所を、ページの中で確かめる所：はじめての練習で「見た」はもう残っていて窓も閉じているので、先に消して窓を開いてから測る
    // こわれた記録でホームが出るかを見る所：「見た」が無いと、はじめての練習の画面になる。見た印だけ足して、ホームを測る
    .replace(/^(\s*check\("こわれた記録[^\n]*?JSON\.stringify\(\{ )(?!tut: true)/gm, '$1tut: true, ')
    .replace(/(?<!localStorage\.clear\(\); )const d = document\.getElementById\("howto"\); d\.dispatchEvent\(new Event\("cancel"\)\)/g, 'localStorage.clear(); const d = document.getElementById("howto"); if (!d.open) d.showModal(); d.dispatchEvent(new Event("cancel"))');
}
export function migrateFirstQa(qa) {
  if (qa.includes('const firstClose = async')) return firstVisible(firstLate(qa));
  const P = '([A-Za-z_$][\\w$]*)';
  let next = qa
    .replace(new RegExp(`if \\(await ${P}\\.locator\\("#howto\\[open\\]"\\)\\.count\\(\\)\\) await \\1\\.click\\("#howto-ok"(?:, \\{[^}]*\\})?\\)`, 'g'), 'await firstClose($1)')
    .replace(new RegExp(`${P}\\.click\\("#howto-ok"(?:, \\{[^}]*\\})?\\)`, 'g'), 'firstClose($1)')
    .replace(new RegExp(`${P}\\.click\\("#f-how"\\)`, 'g'), 'firstClose($1).then(() => $1.click("#f-how"))')
    // 開いた遊び方の窓を測る所は、先に吹き出しをやめて遊び方を開く
    .replace(new RegExp(`const ([\\w$]+) = await ${P}\\.evaluate\\(\\(\\) => (?=[^;\\n]*?"#howto )`, 'g'), 'await firstClose($2).then(() => $2.evaluate(() => openHow())); const $1 = await $2.evaluate(() => ')
    // 遊び方が開くのを待っていた所（Esc で閉じる検査）は、吹き出しが出るのを待つ（Esc で案内をやめるとホームへ戻る）
    .split('waitForFunction(() => document.getElementById("howto").open)').join('waitForFunction(() => !!document.getElementById("core-coach"))')
    // ほかの「はじめは遊び方が開いている」前提は、吹き出しが出ている前提に替える
    .split('.locator("#howto[open]").count() === 1').join('.locator("#core-coach").count() === 1')
    .split('document.getElementById("howto").open && /').join('!!document.getElementById("core-coach") && /')
    // ページの中で「わかった」を押していた所は、吹き出しが出ていればやめてホームへ戻る
    .replace(/(d\.querySelector\("#howto-ok"\)\.click\(\)|document\.getElementById\("howto-ok"\)\.click\(\)|if \(d\.open\) d\.close\(\));?/g, '$1; if (window.Core && Core.coach && Core.coach.active()) Core.coach.leave();')
    .replace(new RegExp(`check\\("「わかった」を押したその場で「見た」が残る", await ${P}\\.locator\\("#howto-ok"\\)\\.evaluate\\(\\(b\\) => \\{ b\\.click\\(\\); (return [^\\n]*?\\}\\); \\}\\)\\);)`, 'g'), (m, v, body) => `check("はじめての練習が始まったその場で「見た」が残る", await ${v}.evaluate(() => { ${body} await firstClose(${v});`)
    .replace(new RegExp(`check\\("(?:はじめて|初めて)開くと遊び方が出る([^"]*)", await ${P}\\.locator\\("#howto\\[open\\]"\\)\\.count\\(\\) === 1`, 'g'), (m, tail, v) => `check("はじめて開くと、遊び方の窓でなく練習の1問と吹き出しが出る${tail}", await ${v}.locator("#howto[open]").count() === 0 && await ${v}.locator("#core-coach").count() === 1`);
  next = firstLate(next);
  if (next === qa) return qa;
  const m = next.match(/^const check = .*$/m);
  return m ? firstVisible(next.replace(m[0], () => `${m[0]}\n${FIRST_CLOSE}`)) : qa;
}

// 古い load()（保存の写しを手で合わせる形）を共通部品 GameStore に切り替える（2026-11-22。表は scripts/store-legacy.mjs。文字が1つでもちがえば替えない）
// 切り替えたら store:begin〜end の印を game-core のすぐあとに置く（中身は下で storeBlock を写す）
export function migrateStore(html) {
  if (STORE.test(html)) return html;
  for (const L of LEGACY_LOADS) {
    if (!html.includes(`\n${L.old}\n`)) continue;
    const call = `function load() {\n  return GameStore.load(KEY, mem, { v: 1, fresh, tidy, bank, doneOf, bookOf${L.opts ? `, ${L.opts}` : ''} }); // 2つの写しの合わせ方は共通部品 GameStore（store:begin〜end）\n}`;
    let next = html.split(`\n${L.old}\n`).join(`\n${call}\n`);
    const at = next.indexOf('<!-- core:end -->');
    next = at >= 0 ? `${next.slice(0, at + 17)}\n<!-- store:begin -->\n<!-- store:end -->${next.slice(at + 17)}` : next.replace(/<\/head>/i, () => '<!-- store:begin -->\n<!-- store:end -->\n</head>');
    return next;
  }
  return html;
}

// sw.js のゲームの枠を取り出す（無ければ古い形から CACHE と SHELL の行を拾う）
export function swRegion(old) {
  const m = old.match(REGION);
  if (m) return m[0];
  const cache = old.match(/^const CACHE\s*=.*$/m);
  const shell = old.match(/^const SHELL\s*=[\s\S]*?\];.*$/m);
  if (!cache || !shell) return null;
  // SHELL が文字の並びだけでないとき（...ASSETS など別の定数を使う）は、写すとその定数が消えるので写さない（#252 の CodeRabbit）
  const items = shell[0].replace(/\/\/.*$/, '').replace(/^const SHELL\s*=\s*\[/, '').replace(/\];\s*$/, '');
  if (!/^\s*(?:"[^"]*"|'[^']*')(?:\s*,\s*(?:"[^"]*"|'[^']*'))*\s*,?\s*$/.test(items)) return null;
  if (!/^const CACHE\s*=\s*["'][\w-]+-v\d+["'];/.test(cache[0])) return null;
  // 枠の無い古い sw.js に CACHE・SHELL のほかの定数や関数（国旗を入れる FLAGS、文字の FONT_CACHE など）があるときは写さない。
  // 写すと CACHE と SHELL だけが残り、その働きが黙って消える（2026-11-17 kokki-shuto の国旗・batsu-doko の文字。incidents/2026-11-17-sw-migration-drops-extras.md）
  const extra = [...old.matchAll(/^(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/gm)].map((x) => x[1]).filter((n) => n !== 'CACHE' && n !== 'SHELL');
  if (extra.length) return null;
  return `// game:begin\n${cache[0]}\n${shell[0]}\n// game:end\n`;
}

// ひな形の sw.js に、ゲームの枠を入れたもの
export function makeSw(old) {
  const region = swRegion(old);
  if (!region) return null;
  return tpl('sw.js').replace(REGION, () => region);
}

// sw.js の SHELL に transfer-qr.js を足す（transfer.js のすぐあと。電波の無いときも引き継ぎの QR を出せるように）。何度かけても同じ
export function withQrShell(sw) {
  return sw.replace(/^(const SHELL\s*=\s*\[[^\]]*?)(["'])\.\/transfer\.js\2/m, (m, head, q) => (/transfer-qr\.js/.test(sw) ? m : `${head}${q}./transfer.js${q}, ${q}./transfer-qr.js${q}`));
}

// ひな形の setup.sh に、ゲームの npm_dir= と next= を入れたもの。has(p) はゲームにそのファイルがあるか。
// 古い写し（版4まで）には npm_dir= の行が無い。そのときは package.json のある所（qa か .）から決める。
// 決めた npm_dir に package.json が無ければ写さない（null）。ひな形の既定の qa のまま写して、
// package.json がルートにある tenbin の Setup check が「qa/package.json が無い」で落ちた（2026-11-30 tenbin #143。incidents/2026-11-30-template-sync-red.md）
export function makeSetup(old, has = () => true) {
  let out = tpl('scripts/setup.sh');
  for (const key of ['npm_dir', 'next']) {
    const line = old.match(new RegExp(`^${key}=.*$`, 'm'));
    if (line) out = out.replace(new RegExp(`^${key}=.*$`, 'm'), () => line[0]);
    else if (key === 'npm_dir') {
      const cd = old.match(/\(cd ([\w./-]+) && npm ci\b/);
      const dir = cd ? cd[1].replace(/\/$/, '') : has('qa/package.json') ? 'qa' : has('package.json') ? '.' : null;
      if (dir === null) return null;
      out = out.replace(/^npm_dir=\S+/m, () => `npm_dir=${dir}`);
    }
  }
  const dir = (out.match(/^npm_dir=(\S+)/m) || [])[1];
  if (!dir || !has(dir === '.' ? 'package.json' : `${dir}/package.json`)) return null;
  return out;
}

// ワークフローの jobs: から下（コメントを除く）。ここが同じなら、上（きっかけ・権限）をひな形にそろえてよい
const jobsPart = (t) => (t.split(/^jobs:\s*$/m)[1] || '').split('\n').filter((l) => !/^\s*#/.test(l) && l.trim()).join('\n');
export const CALLERS = ['qa', 'setup-check', 'link-check', 'ci-failure-issue'].map((n) => `.github/workflows/${n}.yml`);

// SNS への共有を game-core（Core.share）にそろえる（2026-11-27 satou さん「全ゲームに SNS 共有」「共通化も」。何度かけても同じ）:
//   - 結果の画面の、約200本に手で写した5行（X・LINE のリンク・コピー・端末の共有）を Core.share.wire(withUrl) の1行にする
//   - 「引き継ぎ」（data-hk）の入口のすぐあとに、同じ形で「共有」（data-share。ゲームそのものを共有する窓を開く）を足す
//     （routines/ui-rules.md U2：共通部品の入口はフッターに1つ。押した人が自分で開くリンクだけで、外へ勝手に送らない）
export const SHARE_HAND = /^([ \t]*)\$\("toX"\)\.href = "https:\/\/twitter\.com\/intent\/tweet\?text=" \+ encodeURIComponent\(withUrl\);\n[ \t]*\$\("toLine"\)\.href = "https:\/\/line\.me\/R\/share\?text=" \+ encodeURIComponent\(withUrl\);\n[ \t]*const copy = \(t\) => \{ \(navigator\.clipboard \? navigator\.clipboard\.writeText\(t\) : Promise\.reject\(\)\)\.then\(\(\) => toast\("コピーしました"\), \(\) => toast\("コピーできませんでした"\)\); \};\n[ \t]*\$\("copy"\)\.onclick = \(\) => copy\(withUrl\);\n[ \t]*\$\("share"\)\.onclick = \(\) => \{ if \(navigator\.share\) navigator\.share\(\{ text: withUrl \}\)\.catch\(\(\) => \{\}\); else copy\(withUrl\); \};$/m;
export function migrateShare(html) {
  if (!CORE.test(html)) return html;
  const parts = html.split(/(<!-- (?:core|store|a11y):begin[\s\S]*?<!-- (?:core|store|a11y):end -->)/);
  const own = () => parts.filter((x, i) => i % 2 === 0).join('');
  for (let i = 0; i < parts.length; i += 2) parts[i] = parts[i].replace(SHARE_HAND, (m, sp) => `${sp}Core.share.wire(withUrl); // X・LINE・コピー・端末の共有（共通部品 game-core。sync-template の migrateShare）`);
  //   - 感想フォームの入口（data-feedback）が無いゲームには、同じ所に「感想・質問を送る」も足す（2026-11-27 satou さん「質問・意見の問い合わせを全ゲームに」「感想フォームでよい」）
  const needShare = !/\bdata-share\b/.test(own()), needFb = !/\bdata-feedback\b|docs\.google\.com\/forms/.test(own());
  if (needShare || needFb) {
    for (let i = 0; i < parts.length; i += 2) {
      const m = parts[i].match(/(<p>)?(<br>)?<(a|button)\b([^>]*)\bdata-hk\b([^>]*)>([^<]*)<\/\3>(<\/p>)?/);
      if (!m) continue;
      const [all, p0, br, tag, a1, a2, text, p1] = m;
      const short = text === '引き継ぎ', emoji = /^🔁/.test(text);
      const els = [];
      if (needShare) els.push(`<${tag}${a1}data-share${a2}>${short ? '共有' : `${emoji ? '📣 ' : ''}このゲームを共有`}</${tag}>`);
      if (needFb) els.push(`<${tag}${a1}data-feedback="fun"${a2}>${emoji ? '✉️ ' : ''}感想・質問を送る</${tag}>`);
      const add = els.map((el) => (p0 && p1 ? `<p>${el}</p>` : br ? `<br>${el}` : el)).join('');
      parts[i] = parts[i].replace(all, () => all + add);
      break;
    }
  }
  return parts.join('');
}
// ゲームの QA が X のリンクを twitter.com の形だけで見ている所を、公式の x.com も通すようにする（Core.share は x.com/intent/tweet。docs.x.com「Web Intent」）
// ゲームの QA の「写し元の言葉」「言い方」「Ko-fi は2か所」「🎫・チケット」は、そのゲームが書いた所だけを見る（2026-11-27）。
// ひな形の写し（<!-- core:begin〜end --> など）の言葉や、Core.kofi・Core.KOFI に置きかえた Ko-fi の行で、古いゲーム 30 本近くの QA が落ちて配布が止まったため。
// その check の行（と Ko-fi を数える行）の html を gameOwn(html) にし、gameOwn を const html = … の次の行に足す。何度かけても同じ。
const OWN_LINE = /check\("(?:写し元|言い方|Ko-fi|[^"]*🎫|[^"]*チケット)|matchAll\(\/ko-fi/;
const OWN_FN = [
  '// ひな形の写し（<!-- 名前:begin〜end -->）はゲームの言葉ではないので外し、Core.kofi・Core.KOFI は写す前の形にもどして見る（shared-workflows の sync-template が足した）',
  'const gameOwn = (t) => t.replace(/<!-- ([a-z0-9-]+):begin[\\s\\S]*?<!-- \\1:end -->/g, "").split("${Core.KOFI}").join("https://ko-fi.com/satouaaaaa").replace(/Core\\.kofi\\(("(?:[^"\\\\]|\\\\.)*"), ("(?:[^"\\\\]|\\\\.)*")\\)/g, (m, a, b) => "`<p class=\\"note kofi\\">" + JSON.parse(a) + "、<a href=\\"https://ko-fi.com/satouaaaaa\\" target=\\"_blank\\" rel=\\"noopener\\">Ko-fi でコーヒー1杯の応援</a>をもらえると、" + JSON.parse(b) + "の励みになります（任意・遊ぶのはずっと無料）。</p>`");',
].join('\n');
export const ownQa = (qa) => {
  const at = qa.match(/^const html = readFileSync\(path\.join\(root, "index\.html"\), "utf8"\)[^\n]*\n/m);
  if (!at) return qa;
  let lines = qa.split('\n'), hit = false;
  lines = lines.map((l) => {
    let x = l.replace(/html\.replace\(\/<!-- a11y:begin\[\\s\\S\]\*\?<!-- a11y:end -->\/, ""\)/g, () => { hit = true; return 'gameOwn(html)'; });
    if (OWN_LINE.test(x)) x = x.replace(/(?<![\w$"'`])(?:(?<=\.\.\.)|(?<!\.))html(?![\w$])(?!\s*[:=](?!=))/g, (m, i, t) => (t.slice(Math.max(0, i - 8), i) === 'gameOwn(' ? m : (hit = true, 'gameOwn(html)')));
    return x;
  });
  let out = lines.join('\n');
  if (hit && !out.includes('const gameOwn = ')) out = out.replace(at[0], () => `${at[0]}${OWN_FN}\n`);
  return out;
};
export const shareQa = (qa) => qa.replace(/(?<!x\|)twitter\\\.com\\\/intent\\\/tweet/g, () => '(?:x|twitter)\\.com\\/intent\\/tweet');

// SNS で URL を貼ったときの絵と題（OGP）が無いゲームに足す（2026-11-27。209本は og.png つきで入っていて、1本だけ無かった）。
// ogp.me の必須の4つ（og:title・og:type・og:image・og:url）と、X の Cards（docs.x.com「Cards」：twitter:card が無いと og: を使い、summary は正方形の絵）。
// 絵はゲームにある icon-512.png（正方形）を使うので summary。ゲームの名前は transfer.js の data-game から（無ければ足さない）。何度かけても同じ
export function migrateOgp(html, has = () => true) {
  if (/<meta[^>]*property=["']og:title["']/.test(html.replace(CORE, '')) || !/<\/head>/i.test(html)) return html;
  const game = (html.match(/data-game="([a-z0-9-]+)"/) || [])[1];
  const title = (html.match(/<title>([^<]+)<\/title>/) || [])[1];
  if (!game || !title || !has('icon-512.png')) return html;
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const url = `https://satou-aaaaa.github.io/${game}/`;
  const tags = [
    '<!-- ogp（sync-template の migrateOgp が足した。og.png を作ったら og:image と twitter:card を summary_large_image に替える） -->',
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${title}">`,
    desc ? `<meta property="og:description" content="${desc}">` : '',
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${url}icon-512.png">`,
    `<meta property="og:image:alt" content="${title}">`,
    '<meta property="og:locale" content="ja_JP">',
    '<meta name="twitter:card" content="summary">',
  ].filter(Boolean).join('\n');
  const at = html.search(/<meta name="description"[^>]*>/);
  if (at >= 0) { const end = html.indexOf('>', at) + 1; return `${html.slice(0, end)}\n${tags}${html.slice(end)}`; }
  return html.replace(/<\/head>/i, () => `${tags}\n</head>`);
}

// 1つのゲームについて、写したあとの中身を返す（ちがう所だけ）
// 部品（template/parts/<種類>/<名前>.js）：多数のゲームが1字も同じに持っている画面・道具の関数を、ひな形の1か所から写す（2026-11-27。
//   カレンダー 192本・実績 190本・決まった乱数 135本が手で写したまま。incidents/2026-11-27-parts-hand-copied.md）。
//   - まだ印の無いゲーム：ひな形と1字も同じ関数が1つだけあれば、その前後に part:<名前>:begin〜end の印を付ける（中身は変わらない）
//   - 印のあるゲーム：印のあいだをひな形に替える（直すときはひな形を直せば全部に届く）
//   - 形のちがうゲーム（ゲームごとに変えたもの）は触らない
//   index は index.html、data は data.js（決まった乱数。日替わりの問題が全員同じになるよう、ひな形を変えるときは同じ数が出るかを check-parts で確かめる）
export const PARTS = { index: ['cal', 'lateDays', 'playedDays', 'achView', 'nextAch', 'achGot'], data: ['rng', 'seedOf', 'shuffle', 'pickN', 'ri', 'hardPick', 'wrongByRank', 'freshTag', 'wrongByNum', 'lenFix'] };
const partRe = (name) => new RegExp(`([ \\t]*)// part:${name}:begin[^\\n]*\\n[\\s\\S]*?// part:${name}:end`);
export const partBody = (kind, name) => tpl(`parts/${kind}/${name}.js`).replace(/\n+$/, '');
// 前の版の中身（template/parts/<種類>/old/<名前>.<N>.js）。部品を直したあとも、まだ印の無いゲームの前の版の写しに印を付けて新しい版に替える
// （直すと1字も同じでなくなり、印の無いゲームに届かなくなるため。2026-11-27 cal の「5問」。incidents/2026-11-27-transfer-midswap-tab.md）
export const partOld = (kind, name) => {
  const dir = join(T, 'parts', kind, 'old');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.startsWith(`${name}.`) && f.endsWith('.js')).sort().map((f) => readFileSync(join(dir, f), 'utf8').replace(/\n+$/, ''));
};
const partBlock = (kind, name, ind) => `${ind}// part:${name}:begin（shared-workflows の template/parts/${kind}/${name}.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）\n${ind}${partBody(kind, name)}\n${ind}// part:${name}:end`;
export function migrateParts(text, kind) {
  let next = text;
  for (const name of PARTS[kind] || []) {
    const re = partRe(name);
    if (re.test(next)) {
      // 印のあいだにゲーム自前の宣言（関数・定数）が足してあり、それが印の外から使われていれば、替えると消えて「…is not defined」になるので替えない
      // （2026-12-24 machi-enshou：pickN の印の中に自前の pickByRank・rankOn があった。incidents/2026-12-23-qa-midnight-pin.md）
      const m0 = next.match(re), own = [...m0[0].matchAll(/\b(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/g)].map((x) => x[1]).filter((n) => !partBody(kind, name).match(new RegExp(`\\b(?:function|const|let|var)\\s+${n.replace(/\$/g, '\\$')}\\b`)));
      const outside = next.replace(m0[0], '');
      if (own.some((n) => new RegExp(`(?<![\\w$])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(outside))) continue;
      next = next.replace(re, (m, ind) => partBlock(kind, name, ind)); continue;
    }
    const body = [partBody(kind, name), ...partOld(kind, name)].find((x) => next.indexOf(x) >= 0);
    if (!body) continue;
    const i = next.indexOf(body);
    if (next.indexOf(body, i + 1) >= 0) continue; // 2つある
    const ls = next.lastIndexOf('\n', i - 1) + 1, ind = next.slice(ls, i), end = i + body.length;
    if (!/^[ \t]*$/.test(ind) || !(end === next.length || next[end] === '\n')) continue; // 行の途中（ほかの式の中）は触らない
    next = next.slice(0, ls) + partBlock(kind, name, ind) + next.slice(end);
  }
  return next;
}

// 上級の種類を回して選ぶ形（hardPick）へ直すゲーム（scripts/hard-rotate-batch.txt に名前のあるものだけ。時間差で増やす。2026-12-22）
export const hardBatch = () => { try { return readFileSync(join(T, '..', 'scripts', 'hard-rotate-batch.txt'), 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean); } catch { return []; } };

export function plan(dir) {
  const inHardBatch = hardBatch().includes(basename(resolve(dir)));
  const hardFrom = () => fromOf(existsSync(join(dir, 'qa/run.mjs')) ? readFileSync(join(dir, 'qa/run.mjs'), 'utf8') : '');
  const has = (p) => existsSync(join(dir, p));
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const out = [];
  const want = (p, next, note) => { if (next !== null && read(p) !== next) out.push({ path: p, next, note }); };
  const want2 = (p, next, note) => { if (!has(p) || read(p) !== next) out.push({ path: p, next, note }); }; // 無いファイルも足す
  if (has('qa/run.mjs') && has('sw.js') && !read('qa/run.mjs').includes('checkSwStall')) out.push({ path: 'qa/run.mjs', next: null, note: 'checkSwStall を呼んでいない（import { checkSwStall } from "./sw-check.mjs" と、sw.js の中身で check を1行足す）' });
  // はじめての練習（migrateFirstPlay）を足すゲームは、QA の「はじめて開くと遊び方が出る」前提の所も替える
  const firstOn = has('index.html') && A11Y.test(read('index.html')) && FIRST_PLAY.test(migrateFirstPlay(migrateStore(migrateCore(read('index.html')))));
  // ホームの「文字 あ あ あ」を消すゲームは、QA の押す所も替える（dropFsRow と組）
  const fsDrop = has('index.html') && A11Y.test(read('index.html')) && dropFsRow(read('index.html')) !== read('index.html');
  const hardQa = (x) => (inHardBatch && has('data.js') && hardRotate(read('data.js')).state !== 'manual' ? rotateQa(x, hardFrom()) ?? x : x);
  if (has('qa/run.mjs')) want('qa/run.mjs', hardQa(ownQa(shareQa((fsDrop ? dropFsRowQa : (x) => x)(migrateFsQa((firstOn ? migrateFirstQa : (x) => x)(pinShift(pinClock(roundSizes(read('qa/run.mjs')))))))))), firstOn ? '押せる所の 44px を丸めてくらべる・はじめての練習の形・X の公式のリンク・写しの言葉を外して見る' : '押せる所の 44px を丸めてくらべる・X の公式のリンク・写しの言葉を外して見る');
  // sw.js を写せない（独自の働きがある）ゲームには、ひな形の sw.js を前にした sw の検査も写さない。写すと QA が「FLAGS が無い」などで落ちる
  // （2026-11-17 kokki-shuto。incidents/2026-11-17-sw-migration-drops-extras.md）
  const swStuck = has('sw.js') && makeSw(read('sw.js')) === null;
  // 版14：transfer.js の QR の部品は transfer-qr.js に分けた。transfer.js のあるゲームには無くても足す（sw.js の SHELL にも下で足す）
  if (has('transfer.js')) want2('transfer-qr.js', tpl('transfer-qr.js'), has('transfer-qr.js') ? '' : '足した（引き継ぎの QR の部品。箱を開いたときにだけ読む）');
  for (const p of ['transfer.js', 'depth.js', 'qa/a11y.mjs', 'qa/transfer-check.mjs', 'qa/sw-check.mjs', 'qa/depth-check.mjs', 'qa/core-check.mjs']) if (has(p) && !(swStuck && p === 'qa/sw-check.mjs')) want(p, tpl(p));
  if (has('index.html') && CORE.test(read('index.html')) && has('qa/run.mjs') && /core-check/.test(read('qa/run.mjs')) && !has('qa/core-check.mjs')) out.push({ path: 'qa/core-check.mjs', next: tpl('qa/core-check.mjs'), note: '足した。qa/run.mjs から checkCore を呼ぶ' });
  if (has('depth.js') && has('qa') && !has('qa/depth-check.mjs')) out.push({ path: 'qa/depth-check.mjs', next: tpl('qa/depth-check.mjs'), note: '足した。qa/run.mjs から checkDepth を呼ぶ' });
  // sw.js があるのに sw の検査が無いゲームには足す（qa/run.mjs から呼ぶのは手で。下で知らせる）
  if (has('sw.js') && !swStuck && has('qa') && !has('qa/sw-check.mjs')) out.push({ path: 'qa/sw-check.mjs', next: tpl('qa/sw-check.mjs'), note: '足した。qa/run.mjs から checkSwStall を呼ぶ' });
  // 共通部品の置き場 satou-aaaaa/game-core（core.js と GAME-CORE.md がある所）：core.js をひな形そのままに写す
  if (has('GAME-CORE.md') && has('core.js')) { want('core.js', tpl('core/core.js'), '共通部品 game-core（1か所から読むゲームが読む）'); return out; } // ゲームではないので、ほかは写さない
  if (has('index.html')) {
    const html = read('index.html');
    const block = tpl('a11y/a11y.html').match(A11Y)[0];
    let next = A11Y.test(html) ? html.replace(A11Y, () => block) : html;
    const remote = isCoreRemote(dir);
    if (CORE.test(next)) next = next.replace(CORE, () => coreBlock());
    if (A11Y.test(html)) next = migrateOgp(migrateShare(migrateBack(migrateFirstPlay(migrateStore(migrateCore(next))))), has); // 見やすさの設定のあるゲーム（ひな形からできたゲーム）だけ game-core・GameStore に切り替える
    if (A11Y.test(html)) next = migrateFs(next); // 文字の大きさを見やすさの設定（共通）へ（a11y v9）
    if (A11Y.test(html)) next = dropFsRow(next); // ホームの「文字 あ あ あ」を消す（見やすさと二重。ui-rules.md U2）
    if (A11Y.test(html)) next = migrateNextAch(next); // 実績の「あと○で…」の言い回し
    if (A11Y.test(html)) next = migrateKiroku(next); // 成績・お知らせ・長く遊んだら知らせる（kiroku）
    if (KIROKU.test(next)) next = next.replace(KIROKU, () => kirokuBlock());
    if (remote && CORE.test(next)) next = next.replace(CORE, () => coreRemoteBlock()); // 試し：1か所から読む（scripts/core-remote.txt）
    if (A11Y.test(html)) next = migrateParts(next, 'index'); // カレンダー・実績の画面（template/parts/index。1字も同じものだけ）
    if (STORE.test(next)) next = next.replace(STORE, () => storeBlock());
    if (has('qa/run.mjs')) next = keepQaLines(html, next, read('qa/run.mjs'));
    if (A11Y.test(html) || STORE.test(html) || CORE.test(html)) want('index.html', next, '見やすさの設定・保存の共通部品・game-core');
  }
  if (has('sw.js')) {
    let next = makeSw(read('sw.js'));
    if (next !== null && has('transfer.js')) next = withQrShell(next);
    if (next !== null && has('index.html') && CORE.test(read('index.html'))) next = withCoreShell(next, isCoreRemote(dir)); // 1か所から読む試しのゲームは SHELL にも
    const stuckNote = '枠が無く、CACHE・SHELL を拾えないか、ほかの定数・関数（FLAGS・FONT_CACHE など）がある。写すと消えるので写さない（手で game:begin〜game:end の枠を作り、その働きを枠に入れる）';
    // 写せない sw.js でも、SHELL に transfer-qr.js だけは足す（足さないと電波の無いとき引き継ぎの QR が出ない。2026-11-22 batsu-doko）
    const qr = next === null && has('transfer.js') ? withQrShell(read('sw.js')) : null;
    if (qr !== null && qr !== read('sw.js')) want('sw.js', qr, `SHELL に transfer-qr.js だけ足した。ほかは${stuckNote}`);
    else if (next === null) out.push({ path: 'sw.js', next: null, note: stuckNote });
    else want('sw.js', next);
  }
  if (inHardBatch && has('AGENTS.md') && has('data.js') && hardRotate(read('data.js')).state === 'ok') want('AGENTS.md', rotateAgents(read('AGENTS.md'), hardFrom()), '上級を回して選ぶ形にしたので、AGENTS.md に1行');
  if (has('data.js')) want('data.js', migrateParts(inHardBatch ? (() => { const r = hardRotate(read('data.js'), hardFrom()); return r.state === 'ok' ? r.out : read('data.js'); })() : read('data.js'), 'data'), '決まった乱数（template/parts/data。1字も同じものだけ）');
  if (has('scripts/setup.sh')) {
    const setup = makeSetup(read('scripts/setup.sh'), has);
    if (setup === null) out.push({ path: 'scripts/setup.sh', next: null, note: 'npm_dir に package.json が無い（npm_dir= を package.json のあるフォルダにしてから写す）' });
    else want('scripts/setup.sh', setup);
  }
  for (const p of CALLERS) {
    if (!has(p)) continue;
    const t = tpl(p);
    if (jobsPart(read(p)) === jobsPart(t)) want(p, t);
    else if (read(p) !== t) out.push({ path: p, next: null, note: '呼び出しの設定値がひな形とちがうので写さない（きっかけ・権限は手でひな形にそろえる）' });
  }
  return out;
}

// 手元のひな形が origin/main より古ければ、足りないコミットの数を返す（見られなければ null）
export function staleCount(root = join(T, '..')) {
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 }).trim();
  try {
    git('fetch', '-q', '--depth=50', 'origin', 'main');
    return Number(git('rev-list', '--count', 'HEAD..FETCH_HEAD', '--', 'template', 'scripts/sync-template.mjs'));
  } catch { return null; }
}

// 文字の大きさを見やすさの設定（共通。a11y v9）へ移す（2026-11-26）。154本が自分で「文字 あ・あ・あ」と localStorage の 〇〇-fs を持ち、
// ゲームごとに大きさを選び直す必要があった。ホームの3つのボタンは残し、押すと共通の設定（a11y-v1 の fs）を変える。
// 前に選んだ大きさは A11y.fsFrom(FSKEY, 既定) で引き継ぐ。CSS の html.fs1〜3 は html.a11y-fs1〜3 にする。2回かけても同じ
// QA が html の class「fs1〜3」を見ている所を「a11y-fs1〜3」にする（migrateFs と組。otsukai-memo・shokaki-yomi）
// 前のゲームごとの値（〇〇-fs）を入れて試す所は、共通の値（a11y-v1 の fs）を消してから（共通の値があるとそちらが勝つ。kusuri-yomi「2.5 は大きいにもどす」）。
// a11y-read を class で直に足して試す所は A11y.set を使う（共通の設定を変えると印を付け直すので、直に足した印は消える。otsukai-memo）。2026-11-27
const FS_CLEAR = 'localStorage.setItem("a11y-v1", JSON.stringify({ ...JSON.parse(localStorage.getItem("a11y-v1") || "{}"), fs: undefined }))';
export function migrateFsQa(qa) {
  return qa
    .replace(/=> localStorage\.setItem\("([\w-]+-fs)", (String\(fs\)|"[^"]*")\)/g, (m, k, v) => `=> (localStorage.setItem("${k}", ${v}), ${FS_CLEAR})`)
    .replace(/document\.documentElement\.classList\.add\("a11y-read"\)/g, 'A11y.set("read", true)')
    .replace(/document\.documentElement\.classList\.remove\("a11y-read"\)/g, 'A11y.set("read", false)').replace(/classList\.contains\("fs([123])"\)/g, 'classList.contains("a11y-fs$1")').replace(/\(await (\w+)\.reload\(\), await \1\.evaluate\(\(\) => document\.documentElement\.className\)\) === "fs([123])"/g, '(await $1.reload(), await $1.evaluate(() => document.documentElement.classList.contains("a11y-fs$2")))');
}
export function migrateFs(html) {
  if (!/\nfunction fsGet\(\) \{ try \{ const v = \+localStorage\.getItem\(FSKEY\);/.test(html) && !/\nfunction fsGet\(\) \{ if \(FSNOW\)/.test(html)) return html;
  const def = /\nfunction fsGet\(\) \{[^\n]*\? v : 1; \}/.test(html) ? 1 : 2;
  return html
    .replace(/html\.fs([123])\{/g, 'html.a11y-fs$1{')
    .replace(/\nfunction fsGet\(\) \{[^\n]*\n/, () => `\nfunction fsGet() { return A11y.fs(); } // 文字の大きさは見やすさの設定（全ゲーム共通。sync-template の migrateFs）\n`)
    .replace(/\nfunction fsSet\(v\) \{[^\n]*\n/, () => '\nfunction fsSet(v) { A11y.set("fs", v); } // 共通の設定を変える（html の a11y-fs1〜3 も替わる）\n')
    .replace(/\n(?:document\.documentElement\.classList\.remove\("fs1", "fs2", "fs3"\); document\.documentElement\.classList\.add\("fs" \+ fsGet\(\)\);|fsApply\(fsGet\(\)\);)\n/, () => `\nA11y.fsFrom(FSKEY, ${def}); // 前にこのゲームで選んだ大きさを引き継ぐ\ndocument.addEventListener("a11ychange", (e) => { if (e.detail && e.detail.key === "fs") document.querySelectorAll(".fsrow button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.fs === e.detail.value))); }); // 見やすさの窓で変えても、ホームの「文字」の印をそろえる\n`);
}

// ホームの「文字 あ あ あ」（.fsrow）を消す（2026-11-29）。migrateFs で文字の大きさを見やすさの設定（共通）へ移したあとも、
// ホームの3つのボタンが残り、フッターの「見やすさ」と同じ働きの入口が2つになっていた（routines/ui-rules.md U2。177本。
// incidents/2026-11-29-home-max-duplicate-font-size.md）。行まるごとの <div class="fsrow">…</div>・.fsrow の CSS・押したときの処理・
// 印をそろえる a11ychange を消し、home() で使わなくなった fs = fsGet() も消す。fsGet・fsSet・A11y.fsFrom（前の大きさの引き継ぎ）は残す。2回かけても同じ
export const FSROW_LINE = /\n[ \t]*<div class="fsrow"[^\n]*<\/div>[ \t]*(?=\n)/g;
export function dropFsRow(html) {
  if (!new RegExp(FSROW_LINE.source).test(html)) return html;
  let next = html
    .replace(FSROW_LINE, '')
    .replace(/\n\.fsrow\b[^\n]*(?=\n)/g, '')
    .replace(/\n[ \t]*document\.querySelectorAll\("(?:\.fsrow button|\[data-fs\])"\)\.forEach\(\(b\) => \(b\.onclick = [^\n]*(?=\n)/g, '')
    .replace(/\ndocument\.addEventListener\("a11ychange", \(e\) => \{ if \(e\.detail && e\.detail\.key === "fs"\) document\.querySelectorAll\("\.fsrow button"\)[^\n]*(?=\n)/g, '')
    .replace(/document\.querySelectorAll\("\.fsrow button"\)\.forEach\(\(b\) => b\.setAttribute\("aria-pressed", String\(\+b\.dataset\.fs === e\.detail\.value\)\)\); /g, '');
  const i = next.indexOf('\nfunction home() {');
  const e = i < 0 ? -1 : next.indexOf('\n}\n', i);
  if (e > 0) {
    const body = next.slice(i, e);
    if ((body.match(/\bfs\b/g) || []).length === 1) next = next.slice(0, i) + body.replace(/, fs = fsGet\(\)/, '') + next.slice(e);
  }
  return next;
}
// dropFsRow と組。QA がホームの「文字 あ あ あ」を押していた所は、ゲームの fsSet（見やすさの設定を変える）を直に呼ぶ。
// ボタンの印（aria-pressed）を見ていた所は外す。ボタンが3つあると見ていた所は「無い」と見る。2回かけても同じ
export function dropFsRowQa(qa) {
  return qa
    .replace(/(\w+)\.click\('(?:\.fsrow button)?\[data-fs="([123])"\]'\)/g, '$1.evaluate(() => fsSet($2))')
    .replace(/(\w+)\.click\(`\[data-fs="\$\{(\w+)\}"\]`\)/g, '$1.evaluate((v) => fsSet(+v), $2)')
    .replace(/ && await \w+\.locator\('\.fsrow button\[data-fs="[123]"\]\[aria-pressed="true"\]'\)\.count\(\) === 1/g, '')
    .replace(/\(await \w+\.getAttribute\('\.fsrow button\[data-fs="[123]"\]', "aria-pressed"\)\) === "(?:true|false)" && /g, '')
    .replace(/押した大きさが選ばれた印になる（画面の文字とそろう）/g, '画面の文字は大きくなる')
    .replace(/(await \w+\.locator\("\[data-fs\]"\)\.count\(\) === )3/g, (m, a) => `${a}0`)
    .replace(/文字の大きさ3段・/g, '')
    // 押したボタンにフォーカスが残るかを見ていた所（ボタンが無くなるので見ない。nou-damasu）
    .replace(/\n[ \t]*check\("[^"\n]*", await \w+\.evaluate\(\(\) => document\.activeElement && document\.activeElement\.dataset\.fs [^\n]*(?=\n)/g, '')
    // キーボードの枠を見る所は visibility:hidden の部品を数えない（ホームが短くなると、game-core の「？ 遊び方」が題に重なって隠れ、
    // 隠れたボタンは focus できないので「枠が出ない」と数えていた。otsukai-memo の core-help-off）
    .replace(/\.filter\(\(b\) => b\.checkVisibility\(\)\)/g, '.filter((b) => b.checkVisibility({ visibilityProperty: true }))');
}

// 成績のまとめ・更新のお知らせ・長く遊んだら知らせる（共通部品 kiroku。2026-11-26）。
// kiroku:begin〜end の印を core:end のすぐ後ろに置き（中身は plan() が kirokuBlock を写す）、
// home() の bindFooter(); の前（無ければ home() の終わり）に Kiroku.note を1行足す。const s = load() の無い home() には足さない。2回かけても同じ
export const KIROKU = /<!-- kiroku:begin[\s\S]*?<!-- kiroku:end -->/;
export const kirokuBlock = () => `<!-- kiroku:begin（template/kiroku/kiroku.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す） -->\n<script id="game-kiroku">\n${tpl('kiroku/kiroku.js')}</script>\n<!-- kiroku:end -->`;
export const KIROKU_NOTE = '  if (window.Kiroku) Kiroku.note(() => ({ s, tally: typeof tally === "function" ? tally(s) : null, ach: typeof achGot === "function" && typeof ACH !== "undefined" ? [achGot(s).length, ACH.length] : null })); // 成績のまとめ（共通部品 kiroku）\n';
export function migrateKiroku(html) {
  let next = html;
  if (!KIROKU.test(next)) {
    const at = next.indexOf('<!-- core:end -->');
    if (at < 0) return html;
    next = `${next.slice(0, at + 17)}\n<!-- kiroku:begin -->\n<!-- kiroku:end -->${next.slice(at + 17)}`;
  }
  if (!next.includes('// 成績のまとめ（共通部品 kiroku）')) {
    const i = next.indexOf('\nfunction home() {');
    const e = i < 0 ? -1 : next.indexOf('\n}\n', i);
    if (e > 0 && /\n {2}const s = load\(\)/.test(next.slice(i, e))) {
      const b = next.slice(i, e).lastIndexOf('\n  bindFooter();');
      const at = b >= 0 ? i + b + 1 : e + 1;
      next = next.slice(0, at) + KIROKU_NOTE + next.slice(at);
    }
  }
  return next;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let args = process.argv.slice(2);
  const check = args[0] === '--check';
  if (check) args = args.slice(1);
  // --only=<ファイル,...>：そのファイルだけを見る（共通部品 game-qa が、PR で足した・直した写しだけを見るのに使う）
  const only = args[0] && args[0].startsWith('--only=') ? args.shift().slice(7).split(',').filter(Boolean) : null;
  const dirs = args;
  if (!dirs.length) { console.error('使い方: node scripts/sync-template.mjs [--check] [--only=<ファイル,...>] <ゲームのフォルダ> [...]'); process.exit(2); }
  if (!check && process.env.SYNC_ALLOW_STALE !== '1') {
    const n = staleCount();
    if (n === null) console.log('⚠ 手元のひな形が最新か確かめられなかった（git かネットが無い）。写す前に shared-workflows で git pull しておく');
    else if (n > 0) {
      console.error(`✗ 手元の shared-workflows のひな形が origin/main より ${n} コミット古い。古いひな形で写すと、新しい直しを消してしまう。shared-workflows で git pull してからもう一度（わざとなら SYNC_ALLOW_STALE=1）`);
      process.exit(3);
    }
  }
  let diff = 0;
  for (const dir of dirs) {
    const todo = plan(dir).filter((t) => !only || only.includes(t.path));
    if (!todo.length) { console.log(`✓ ${dir}: ひな形どおり`); continue; }
    for (const t of todo) {
      // 呼び出しの設定値（時間切れなど）を変えたゲームはあるので、--only のときは知らせるだけにする
      if (only && t.next === null && CALLERS.includes(t.path)) { console.log(`⚠ ${dir}/${t.path}: ${t.note}`); continue; }
      diff++;
      if (t.next === null) { console.log(`✗ ${dir}/${t.path}: ${t.note}`); continue; }
      if (check) console.log(`✗ ${dir}/${t.path}: ひな形とちがう${t.note ? `（${t.note}）` : ''}`);
      else { writeFileSync(join(dir, t.path), t.next); console.log(`→ ${dir}/${t.path} を写した${t.note ? `（${t.note}）` : ''}`); }
    }
  }
  if (check && diff) process.exit(1);
  if (!check && diff) console.log('写したあとは、ゲームで node qa/run.mjs を回す。sw.js の動きを大きく変えたときは CACHE の版を上げる');
}

// 「あと4種類で「5種類」」は、実績の名前が数と単位だけのとき、同じことを2回言っているように読めて分かりにくい（2026-12-27 公開ゲームを遊んで）。
// 「実績「5種類」まで、あと4種類」にする（何を目指しているかを先に言う）。何度かけても同じ。形のちがうゲームは触らない
export function migrateNextAch(html) {
  return html.replace(/あと\$\{nx\.left\}\$\{nx\.unit\}で「\$\{nx\.name\}」/g, '実績「${nx.name}」まで、あと${nx.left}${nx.unit}');
}

// 「戻る」でゲームから出ないように（Core.screens.mark・route。routines/ui-rules.md「ページの分け方」6。2026-11-23 satou さん「#で戻れるように全部直す」）。
// app.innerHTML で画面を描き替えるゲームの、トップレベルの関数（行頭の function 名前(…) { で終わる行）のうち、
//   home      → 最初に Core.screens.route({}, home); Core.screens.mark("");
//   ほかで app.innerHTML = を書く関数 → 最初に Core.screens.mark("<関数の名前>");
// を足す。履歴は [ホーム] か [ホーム, #画面] の2つまでなので、「戻る」はいつもホームへ。何度かけても同じ。形のちがうゲームは触らない。
export function migrateBack(html) {
  const BACK_MARK = '// 「戻る」でホームへ（sync-template の migrateBack）'; // 関数の中に置く（上のほうで呼ばれても使える）
  if (!CORE.test(html) || /Core\.screens\.route\(/.test(html.replace(CORE, ''))) return html;
  const lines = html.split('\n');
  const head = /^(async )?function (\w+)\([^)]*\)\s*\{\s*$/;
  let name = null, start = -1;
  const draws = new Map(); // 関数名 → 宣言の行
  const coreAt = lines.findIndex((l) => /<!-- core:begin/.test(l)), coreEnd = lines.findIndex((l) => /<!-- core:end/.test(l));
  for (let i = 0; i < lines.length; i++) {
    if (i >= coreAt && i <= coreEnd) continue;
    const m = lines[i].match(head);
    if (m) { name = m[2]; start = i; continue; }
    if (/^\S/.test(lines[i])) { name = null; continue; } // 行頭に何かあればトップレベルの関数の外
    if (name && /\bapp\.innerHTML\s*=/.test(lines[i]) && !draws.has(name)) draws.set(name, start);
  }
  if (!draws.has('home') || draws.size < 2) return html;
  const order = [...draws.entries()].sort((a, b) => b[1] - a[1]); // 下から足す（行の番号がずれない）
  for (const [fn, at] of order) {
    const add = fn === 'home' ? '  Core.screens.route({}, home); Core.screens.mark("");' : `  Core.screens.mark("${fn}");`;
    lines.splice(at + 1, 0, `${add} ${BACK_MARK}`);
  }
  return lines.join('\n');
}

