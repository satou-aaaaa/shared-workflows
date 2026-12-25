// design-doc.yml が sparse-checkout で取る道具の .mjs が import する相対のファイルも、同じ一覧に入っているかを見る（check.sh と CI の Lint が呼ぶ。Claude は使わない）。
// 2026-12-25 design-doc.mjs が scripts/lib/git-env.mjs を import するようになったのに一覧へ足し忘れ、全リポジトリの新しい PR の Design doc が
// 「Cannot find module .../scripts/lib/git-env.mjs」で赤になった（incidents/2026-12-25-design-doc-sparse-lib.md）。
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

/** sparse-checkout の行（ファイルかフォルダ）で file が取れるか */
export const covered = (list, file) => list.some((e) => file === e || file.startsWith(e.replace(/\/?$/, '/')));

/** ワークフローの sparse-checkout の一覧 */
export function sparseList(yml) {
  const m = /sparse-checkout:\s*\|\n((?:\s+\S.*\n?)+)/.exec(yml);
  return m ? m[1].split('\n').map((s) => s.trim()).filter(Boolean) : [];
}

/** file（root からの相対）が import する相対ファイルを、再帰的に集める */
export function relImports(root, file, seen = new Set()) {
  if (seen.has(file) || !existsSync(path.join(root, file))) return seen;
  seen.add(file);
  const text = readFileSync(path.join(root, file), 'utf8');
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    relImports(root, path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1])), seen);
  }
  return seen;
}

export function missing(root, yml) {
  const list = sparseList(yml);
  const bad = [];
  for (const e of list.filter((x) => x.endsWith('.mjs'))) {
    for (const f of relImports(root, e)) if (!covered(list, f)) bad.push(`${e} が import する ${f}`);
  }
  return bad;
}

if (process.argv.includes('--self-test')) {
  const yml = 'with:\n  sparse-checkout: |\n    scripts/a.mjs\n    repos.txt\n';
  if (sparseList(yml).join() !== 'scripts/a.mjs,repos.txt' || covered(['scripts/a.mjs'], 'scripts/lib/x.mjs') || !covered(['scripts/lib'], 'scripts/lib/x.mjs')) {
    console.error('✗ check-sparse-imports の自己検査が通らない'); process.exit(1);
  }
  console.log('✓ check-sparse-imports 自己検査');
  process.exit(0);
}

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0;
for (const w of ['design-doc.yml']) {
  const bad = missing(root, readFileSync(path.join(root, '.github/workflows', w), 'utf8'));
  for (const b of bad) { console.error(`::error::${w} の sparse-checkout に足りない：${b}。一覧に足す`); n++; }
}
if (n) process.exit(1);
console.log('✓ sparse-checkout の一覧に import 先が全部ある');
