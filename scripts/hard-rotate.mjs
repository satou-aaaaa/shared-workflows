// 上級の種類の選び方を hardPick（回して選ぶ）に直す。ひな形のまま（でたらめに3つ引く）のゲームの data.js だけを直す。
// 使い方: node scripts/hard-rotate.mjs [--write] <ゲームのフォルダ>   （--write なしは、直せるかを見るだけ）
// きっかけ: incidents/2026-12-22-hard-kinds-repeat.md（5種類から3つをでたらめに選ぶと前の日と6割重なる）。
// 直し方: 2026-12-24 以降の日だけ hardPick にして、過去の日は前のまま。今日のむずかしい1問は、上級の3種類のほかから選ぶ。
// qa/run.mjs の「上級」の検査と AGENTS.md の1行も同じ形のものだけ直す（rotateQa・rotateAgents）。sync-template.mjs が、scripts/hard-rotate-batch.txt に名前のあるゲームにだけ使う。
// ひな形とちがう形（半分ずつ交代・自前の計算）のゲームは触らず「手で」と出す。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { partBody } from './sync-template.mjs';

const FROM = '2026-12-24';
// QA が「過去の日」の5問・上級の見本（snap）に固定している日が 2026-12-24 以降（2027-01-01 など）にあるゲームは、その日の問題を変えないよう、切り替えをその翌日にする
// （2026-12-22 futan-wariai の QA「過去の日の5問と上級3問が作ったときのまま」が落ちた。kaden・seinen は手で 2027-01-02 にしていた）
export function fromOf(qaSrc = '') {
  const line = String(qaSrc).split('\n').find((l) => /const snap\b/.test(l)) || '';
  const ds = [...line.matchAll(/"(\d{4}-\d\d-\d\d)"/g)].map((m) => m[1]).filter((d) => d >= FROM).sort();
  return ds.length ? new Date(Date.parse(ds[ds.length - 1]) + 864e5).toISOString().slice(0, 10) : FROM;
}
const OLD_DAILY = 'h = pickN(R, kindsOf(2), 1);';
const OLD_HARD = '  function hardTags(date) {\n    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);\n    return h.map((id, i) => `${id}|${date}:h${i}`);\n  }';

export function rotate(src, from = FROM) {
  if (/part:hardPick:begin|hardPick\(/.test(src)) return { state: 'done' };
  if (!src.includes(OLD_HARD) || !src.includes(OLD_DAILY) || src.split(OLD_DAILY).length !== 2) return { state: 'manual' };
  if (!/function seedOf|part:seedOf:begin/.test(src) || !/function pickN|part:pickN:begin/.test(src)) return { state: 'manual' };
  const part = `  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）\n  ${partBody('data', 'hardPick')}\n  // part:hardPick:end\n`;
  const gate = `  // ${from} から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。\n  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない\n  const HARD_ROT_FROM = "${from}";\n  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);\n`;
  let out = src.replace(OLD_DAILY, 'h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);');
  const hardNew = OLD_HARD.replace('  function hardTags(date) {\n', '  function hardTags(date) {\n    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);\n');
  out = out.replace(OLD_HARD, hardNew);
  const at = out.indexOf('  // 今日の5問');
  const dailyAt = at >= 0 ? at : out.indexOf('  function dailyTags');
  if (dailyAt < 0) return { state: 'manual' };
  return { state: 'ok', out: out.slice(0, dailyAt) + part + gate + out.slice(dailyAt) };
}

const QA_DECL = 'const bad = [], cover = new Set(); let sameAsPrev = 0, prev = "";';
const QA_COND = 'hk.some((k) => G.BY[k].lv !== 2) || hk.includes(dk[4])) bad.push(d + " 上級");';
export function rotateQa(src, from = FROM) {
  if (src.includes('prevHk') || !src.includes(QA_DECL) || !src.includes(QA_COND) || src.split(QA_COND).length !== 2) return null;
  return src.replace(QA_DECL, QA_DECL.replace('prev = "";', 'prev = "", prevHk = [];'))
    .replace(QA_COND, `(d >= "${from}" ? hk.filter((k) => G.BY[k].lv === 2).length < 2 || hk.some((k) => G.BY[k].lv < 1) : hk.some((k) => G.BY[k].lv !== 2)) || hk.includes(dk[4]) || (d > "${from}" && prevHk.some((k) => hk.includes(k)))) bad.push(d + " 上級");\n    prevHk = hk;`);
}
const agLine = (from) => `- ${from} から上級の種類は前の日と重ならないよう回して選ぶ（\`hardPick\`。5種類から3つをでたらめに選ぶと前の日と6割重なったため。足りない種類は「ふつう」から1つ足す。今日のむずかしい1問は上級の3種類のほかから選ぶ）。それより前の日の問題は変えない。QA が3年分で見る。`;
export function rotateAgents(src, from = FROM) { return src.includes('hardPick') ? null : src.replace(/\n*$/, '\n') + agLine(from) + '\n'; }

if (process.argv[1] && process.argv[1].endsWith('hard-rotate.mjs')) {
  const args = process.argv.slice(2), write = args.includes('--write'), dir = args.find((a) => !a.startsWith('--'));
  if (!dir) { console.error('使い方: node scripts/hard-rotate.mjs [--write] <ゲームのフォルダ>'); process.exit(2); }
  const p = join(dir, 'data.js');
  if (!existsSync(p)) { console.log(`- ${dir}: data.js が無い`); process.exit(0); }
  const r = rotate(readFileSync(p, 'utf8'));
  if (r.state === 'done') console.log(`✓ ${dir}: もう hardPick を使っている`);
  else if (r.state === 'manual') console.log(`△ ${dir}: ひな形とちがう形なので手で（routines/game-fun.md）`);
  else { if (write) writeFileSync(p, r.out); console.log(`${write ? '直した' : '直せる'} ${dir}: data.js（${FROM} 以降の上級）。AGENTS.md に1行・QA に前の日と重ならない検査を足す`); }
}
