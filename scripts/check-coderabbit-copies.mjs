// ひな形の写し（ゲームでは直さず shared-workflows で直すファイル）を、ゲームの PR で CodeRabbit に読ませない設定になっているかを確かめる
// （check.sh と CI の Lint が呼ぶ。Claude は使わない）。incidents/2026-12-18-template-copy-review-pileup.md
// 見ること: template/.coderabbit.yaml の reviews.path_filters に、写しのファイルを除く行（!transfer.js など）が全部ある。
//   sw.js は除かない（game:begin〜game:end の中はゲームの持ち物で、game-dev.md の「sw.js を変えたら CodeRabbit を待つ」が見る）。
//   前は path_filters が空で、新作の PR #1 のたびに写しへの指摘が20本の Issue（#209〜#721）に溜まり、ゲームでは直せないので同じ指摘が何度も出た。
//   写しの正（template/）は shared-workflows の PR で CodeRabbit が読む。
import { readFileSync } from 'node:fs';

const COPIES = ['transfer.js', 'transfer-qr.js', 'depth.js', 'qa/a11y.mjs', 'qa/transfer-check.mjs', 'qa/core-check.mjs', 'qa/sw-check.mjs', 'qa/depth-check.mjs', 'scripts/setup.sh'];
const y = readFileSync('template/.coderabbit.yaml', 'utf8');
const block = y.match(/^ {2}path_filters:\s*\n((?: {4}- .*\n|\s*#.*\n)+)/m);
const filters = block ? [...block[1].matchAll(/^ {4}- ["']?([^"'\n#]+?)["']?\s*(?:#.*)?$/gm)].map((m) => m[1]) : [];
const miss = COPIES.filter((f) => !filters.includes(`!${f}`));
if (miss.length) {
  console.error(`✗ template/.coderabbit.yaml の reviews.path_filters に、ひな形の写しを除く行が足りない: ${miss.map((f) => '!' + f).join(' ')}`);
  console.error('  （ゲームの PR で写しに指摘が出ても、ゲームでは直せない。写しはひな形の PR で読ませる）');
  process.exit(1);
}
console.log(`✓ template/.coderabbit.yaml：ひな形の写し ${COPIES.length} 本をゲームの PR のレビューから除いている`);
