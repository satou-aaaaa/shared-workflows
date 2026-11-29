// 感想の行き先（ゲームのリンク）と、感想を読む手順書がずれていないかを確かめる（check.sh と CI の Lint が呼ぶ。Claude は使わない）。
// 2026-11-21 にゲームのリンクを Google フォームへ替えたのに、週1の routines/game-feedback.md は GitHub の Issue だけを読み続け、
// 届いた感想が誰にも読まれなかった（incidents/2026-11-29-google-form-answers-not-read.md）。
// 見ること: template/core/core.js の FORM（ゲームが開く感想フォーム）の URL が、routines/game-feedback.md に書いてあり、
//          手順書にその回答を読む手順（「Google フォームの新しい回答を読む」）と「読めなかったら『0件』と書かない」がある。
import { readFileSync } from 'node:fs';

const errors = [];
const core = readFileSync('template/core/core.js', 'utf8');
const doc = readFileSync('routines/game-feedback.md', 'utf8');
const m = core.match(/const FORM = "([^"]+)"/);
if (!m) errors.push('template/core/core.js に const FORM = "…" が無い（感想の行き先が読めない）');
else {
  if (!doc.includes(m[1])) errors.push(`routines/game-feedback.md に、ゲームが開く感想フォームの URL（${m[1]}）が無い。行き先を替えたら、読む手順も同じ PR で替える`);
  if (/docs\.google\.com\/forms/.test(m[1]) && !/^\d+\. Google フォームの新しい回答を読む/m.test(doc)) errors.push('routines/game-feedback.md の手順に「Google フォームの新しい回答を読む」が無い');
}
if (!/読めなかったら「0件」と書かない/.test(doc)) errors.push('routines/game-feedback.md に「読めなかったら「0件」と書かない」が無い（読めない週を0件と取りちがえる）');
if (errors.length) { for (const e of errors) console.error('✗ ' + e); process.exit(1); }
console.log('feedback-route: 感想の行き先と、読む手順書がそろっています');
