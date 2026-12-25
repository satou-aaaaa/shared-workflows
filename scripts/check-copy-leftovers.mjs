// 新作を前のゲーム（写し元）の画面を土台に作ったとき、写し元の答え・2段目の言葉・出典の名前が新作に残っていないかを見る（Claude は使わない。どの AI でも人でも使える）。
// 使い方: node scripts/check-copy-leftovers.mjs <写し元のフォルダ> <新作のフォルダ>   残っていれば終了コード 1
// 見る言葉: 写し元の data.js（または gen.js）が出す TERMS・ORGS の答えの名前、GROUPS の name・sub、SRC の表示名と、それを切った語。
// 見る所: 新作の index.html（ひな形の写し <!-- 名前:begin〜end --> は外す）・data.js・gen.js・README.md・感想フォーム（.github/ISSUE_TEMPLATE/feedback.yml）・manifest.webmanifest。新作の答えの名前と同じ言葉は数えない。
// きっかけ: 2026-12-03 日食月食よみ（shoku-yomi #1）で、雑節よみから写した2段目のまちがいの案内（「春分・秋分か、太陽の位置か」）と、
//           自分で書いたまちがいの選び肢「春分の日のころ」が、各ゲームの「写し元の言葉」の検査（手で書いた言葉の表）をすり抜けた（incidents/2026-12-03-game-copy-leftover-hint.md）。
import { readFileSync, existsSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';

// 絵文字の写し残し（2026-12-25 雪よみから写した新作4本で、カード見出しの ❄️ が残った）。
// 写し元の index.html（自分で書いた所）にあり、新作にもあり、写し元のまわりのほかのゲームでは2本以下しか使わない絵文字は、題材の絵とみなして知らせる。
const EMO = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
const ownOf = (t) => t.replace(/<!-- ([a-z0-9-]+):begin[\s\S]*?<!-- \1:end -->/g, '');
export const emojisIn = (dir) => { const f = path.join(dir, 'index.html'); return existsSync(f) ? new Set(ownOf(readFileSync(f, 'utf8')).match(EMO) || []) : new Set(); };
export function emojiLeftovers(from, to) {
  const f = path.resolve(from), t = path.resolve(to), sib = path.dirname(f);
  const others = readdirSync(sib).map((d) => path.join(sib, d)).filter((d) => d !== f && d !== t && existsSync(path.join(d, 'index.html')));
  const count = new Map();
  for (const d of others) for (const e of emojisIn(d)) count.set(e, (count.get(e) || 0) + 1);
  const toSet = emojisIn(to);
  return [...emojisIn(from)].filter((e) => toSet.has(e) && (count.get(e) || 0) <= 2);
}
if (process.argv[2] === '--self-test') {
  const root = mkdtempSync(path.join(os.tmpdir(), 'cl-emoji-'));
  const mk = (n, e) => { mkdirSync(path.join(root, n)); writeFileSync(path.join(root, n, 'index.html'), `<div>${e.join(' ')}</div>`); };
  mk('src', ['📰', '❄️', '🎯']); mk('o1', ['📰', '🎯']); mk('o2', ['📰', '🎯']); mk('o3', ['📰', '🎯']); mk('copy', ['📰', '❄️', '🎯']); mk('fixed', ['📰', '🐾', '🎯']);
  const bad = emojiLeftovers(path.join(root, 'src'), path.join(root, 'copy')), ok = emojiLeftovers(path.join(root, 'src'), path.join(root, 'fixed'));
  rmSync(root, { recursive: true, force: true });
  if (bad.join() !== '❄️' || ok.length) { console.error('✗ check-copy-leftovers 絵文字の自己試験', bad, ok); process.exit(1); }
  console.log('✓ check-copy-leftovers 絵文字の自己試験');
  process.exit(0);
}
const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error('使い方: node scripts/check-copy-leftovers.mjs <写し元のフォルダ> <新作のフォルダ>'); process.exit(2); }
// フォルダの名前をまちがえたときに「何も無いので通った」にしない（CodeRabbit #760）
for (const [d, need] of [[from, '写し元'], [to, '新作']]) if (!existsSync(path.join(d, 'index.html')) && !existsSync(path.join(d, 'data.js')) && !existsSync(path.join(d, 'gen.js'))) { console.error(`✗ ${need}のフォルダ ${d} に index.html・data.js・gen.js が無い`); process.exit(2); }
const req = createRequire(import.meta.url);
const dataOf = (dir) => { for (const f of ['data.js', 'gen.js']) { const p = path.resolve(dir, f); if (existsSync(p)) { try { return req(p); } catch { /* 読めない形は飛ばす */ } } } return {}; };
const words = (G) => {
  const w = new Set();
  for (const t of [...(G.TERMS || []), ...(G.ORGS || [])]) if (typeof t === 'string') w.add(t);
  for (const g of Object.values(G.GROUPS || {})) for (const k of ['name', 'sub']) if (g && typeof g[k] === 'string') w.add(g[k]);
  for (const s of Object.values(G.SRC || {})) if (Array.isArray(s) && typeof s[0] === 'string') w.add(s[0]);
  return w;
};
// 言葉は「・」「、」や助詞で切って、2字以上の漢字・カタカナの語にする（「春分・秋分をもとにする」→ 春分・秋分。案内の文に一部だけ写っても見つける）
const split = (t) => t.split(/[・、。，（）()「」『』\s]|を|に|の|で|が|は|と|から|まで|する|して|など/).map((x) => (x.match(/[\u4e00-\u9fff\u30a0-\u30ffー々]{2,}/g) || [])).flat();
const N = dataOf(to);
// 新作が自分の中身として使う言葉（答え・2段目・わけ・ヒント）は数えない（「太陽」「月」のように題材が重なる語）
const mineText = [...words(N), ...Object.values(N.GRP_WHY || {}), ...(N.KINDS || []).flatMap((k) => [k.name, k.look, k.key, k.why].filter((x) => typeof x === 'string'))].join('\n');
const old = [...new Set([...words(dataOf(from))].flatMap((x) => [x, ...split(x)]))].filter((x) => [...x].length >= 2 && !/^何/.test(x) && !mineText.includes(x)); // 「何度」「何日」のような問いの語は数えない
const own = (t) => t.replace(/<!-- ([a-z0-9-]+):begin[\s\S]*?<!-- \1:end -->/g, '');
// 感想フォームの入力例・manifest の説明も手で書く所（岩石なかま分けから写した14本で入力例「片麻岩と結晶片岩…」が残った。incidents/2026-11-18-game-copy-manifest-feedback.md）
const texts = ['index.html', 'data.js', 'gen.js', 'README.md', '.github/ISSUE_TEMPLATE/feedback.yml', 'manifest.webmanifest'].filter((f) => existsSync(path.join(to, f))).map((f) => [f, own(readFileSync(path.join(to, f), 'utf8'))]);
const hits = [];
for (const w of old) for (const [f, t] of texts) if (t.includes(w)) hits.push(`${f}: 「${w}」`);
const emo = emojiLeftovers(from, to);
if (emo.length) { console.log(`✗ 写し元（${path.basename(path.resolve(from))}）の題材の絵文字が残っている：${emo.join(' ')}（index.html の自分で書いた所。題材に合う絵に替える）`); process.exit(1); }
if (!old.length) { console.log('△ 写し元の data.js・gen.js から言葉を読めなかった（TERMS・GROUPS・SRC が無い）。手で確かめる'); process.exit(0); }
if (hits.length) { console.log(`✗ 写し元（${path.basename(path.resolve(from))}）の言葉が残っている：\n  ${hits.join('\n  ')}`); process.exit(1); }
console.log(`✓ 写し元（${path.basename(path.resolve(from))}）の言葉 ${old.length}個は残っていない`);
