// ひな形の QA・Setup check・Secret scan が、下書き（draft）を外したとき（ready_for_review）にも動くかを確かめる（check.sh と Lint が呼ぶ。Claude は使わない）。
// 下書きのあいだに3つの検査が終わると、自動マージの判定（workflow_run）は下書きを理由に見送る。下書きを外しても pull_request の既定
// （opened・synchronize・reopened）には ready_for_review が無く、判定し直されない（kenketsu-dekiru #1・yohou-kotoba #1・tsuki-katachi #1 の CodeRabbit。#311・#329・#534）。
import { readFileSync } from 'node:fs';

let ng = 0;
for (const f of ['qa', 'setup-check', 'secret-scan']) {
  const y = readFileSync(`template/.github/workflows/${f}.yml`, 'utf8');
  const m = y.match(/^ {2}pull_request:\n((?: {4}.*\n)*)/m);
  const types = m && (m[1].match(/^ {4}types:\s*\[([^\]]*)\]/m) || [])[1];
  const has = !!types && types.split(',').map((s) => s.trim()).includes('ready_for_review');
  console.log(`${has ? '✓' : '✗'} template/.github/workflows/${f}.yml の pull_request に ready_for_review がある`);
  if (!has) ng++;
}
if (ng) { console.error(`✗ 下書きを外したときに動かない検査が ${ng} 本ある（types: [opened, synchronize, reopened, ready_for_review] を足す）`); process.exit(1); }
