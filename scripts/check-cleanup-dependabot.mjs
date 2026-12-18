// 共通部品 branch-cleanup.yml と dependabot-automerge.yml の手順を、gh の作り物で動かして確かめる（Lint から呼ぶ。Claude は使わない）。
//   使い方: node scripts/check-cleanup-dependabot.mjs   （要るのは Node.js・bash・jq。ネットにはつながない）
// 見ること:
//   branch-cleanup: 候補にしたあとに同じブランチへ push されて先端が変わっていたら、消さずに残す（削除の直前にもう一度先端の SHA を見る。
//     kaden-anzen #1・kaji-mamoru #1・シリーズの CodeRabbit。#344・#387・#549）。変わっていなければ消す。
//   dependabot-automerge: ラベル「自動マージしない」が付いた PR は予約せず、予約済みなら外す（kenken・#549・#311 の CodeRabbit）。付いていなければ予約する。
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, chmodSync, rmSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

let ng = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ' ' + JSON.stringify(info)}`); if (!ok) ng++; };

// ワークフローの steps から、name の行から始まる step の run: | の中身を取り出す（字下げを外す）
function runOf(file, stepName) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const at = lines.findIndex((l) => l.includes(`- name: ${stepName}`));
  if (at < 0) throw new Error(`${file} に step「${stepName}」が無い`);
  const r = lines.findIndex((l, i) => i > at && /^\s+run: \|\s*$/.test(l));
  if (r < 0) throw new Error(`${file} の step「${stepName}」に run: | が無い`);
  const ind = lines[r].match(/^\s*/)[0].length + 2;
  const out = [];
  for (let i = r + 1; i < lines.length; i++) {
    if (lines[i].trim() === '') { out.push(''); continue; }
    if (lines[i].match(/^\s*/)[0].length < ind) break;
    out.push(lines[i].slice(ind));
  }
  return out.join('\n');
}

function withGh(shimBody, fn) {
  const d = mkdtempSync(`${tmpdir()}/ghshim-`);
  mkdirSync(`${d}/bin`);
  writeFileSync(`${d}/bin/gh`, `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${d}/calls"\n${shimBody}\n`);
  chmodSync(`${d}/bin/gh`, 0o755);
  try { return fn(d); } finally { rmSync(d, { recursive: true, force: true }); }
}
const calls = (d) => (existsSync(`${d}/calls`) ? readFileSync(`${d}/calls`, 'utf8') : '');
const sh = (script, env, d) => spawnSync('bash', ['-euo', 'pipefail', '-c', script], { env: { PATH: `${d}/bin:${process.env.PATH}`, HOME: d, ...env }, encoding: 'utf8' });

// ---- branch-cleanup ----
{
  const script = runOf('.github/workflows/branch-cleanup.yml', '片付ける');
  const shim = (currentSha) => `
args="$*"
case "$args" in
  *"--paginate"*"/branches?"*) printf 'old-branch\\tfalse\\tsha-listed\\n' ;;
  *"pulls?state=open"*) echo 0 ;;
  *"/commits/"*) echo 2020-01-01T00:00:00Z ;;
  *"/compare/"*) echo 0 ;;
  *"pulls?state=closed"*) echo 0 ;;
  *"-X DELETE"*) : ;;
  *"/git/ref/heads/"*|*"/git/refs/heads/"*) echo ${currentSha} ;;
  *) echo "知らない呼び出し: $args" >&2; exit 9 ;;
esac`;
  const env = { R: 'o/r', OWNER: 'o', DEFAULT: 'main', KEEP: '^$', KEEP_DAYS: '0', DROP_CLOSED: '', DRY_RUN: 'false', GITHUB_STEP_SUMMARY: '/dev/null' };
  const same = withGh(shim('sha-listed'), (d) => { const r = sh(script, env, d); return { r, c: calls(d) }; });
  check('branch-cleanup：先端が候補にしたときのままなら消す', same.r.status === 0 && /-X DELETE repos\/o\/r\/git\/refs\/heads\/old-branch/.test(same.c), { status: same.r.status, err: same.r.stderr.slice(0, 200), calls: same.c });
  const moved = withGh(shim('sha-pushed-later'), (d) => { const r = sh(script, env, d); return { r, c: calls(d) }; });
  check('branch-cleanup：候補にしたあとに先端が動いた（push された）ブランチは消さない', moved.r.status === 0 && !/-X DELETE/.test(moved.c), { status: moved.r.status, err: moved.r.stderr.slice(0, 200), calls: moved.c });
}
// ---- dependabot-automerge ----
{
  const script = runOf('.github/workflows/dependabot-automerge.yml', 'patch/minor 更新の自動マージを予約');
  const run = (labels) => withGh('exit 0', (d) => { const r = sh(script, { PR_URL: 'https://github.com/o/r/pull/1', GH_TOKEN: 'x', LABELS: JSON.stringify(labels) }, d); return { r, c: calls(d) }; });
  const none = run(['dependencies']);
  check('dependabot-automerge：「自動マージしない」が無ければ自動マージを予約する', none.r.status === 0 && /pr merge --auto --squash/.test(none.c), { err: none.r.stderr.slice(0, 200), calls: none.c });
  const hold = run(['dependencies', '自動マージしない']);
  check('dependabot-automerge：「自動マージしない」が付いていたら予約せず、予約済みなら外す', hold.r.status === 0 && !/--auto/.test(hold.c) && /pr merge --disable-auto/.test(hold.c), { err: hold.r.stderr.slice(0, 200), calls: hold.c });
}
if (ng) { console.error(`✗ branch-cleanup・dependabot-automerge の検査が ${ng} 件落ちた`); process.exit(1); }
console.log('✓ branch-cleanup・dependabot-automerge の手順の検査が通った');
