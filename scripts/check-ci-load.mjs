// 全ゲームで PR ごとに動く CI が、同時実行の枠（無料は20ジョブ。GitHub Docs「Actions limits」
// https://docs.github.com/en/actions/reference/limits ）を無駄に使わない形かを調べる（Lint から呼ぶ）。
// 2026-12-01 ひな形の一斉配布で62本の PR が16分で開き、枠が朝4時ごろまで埋まった（incidents/2026-12-01-ci-queue-template-sync.md）。調べること:
//   1. ひな形（template/.github/workflows）で pull_request に動く呼び出しは、呼び出し側か共通部品のジョブに concurrency があり、
//      PR の古い実行を止める（cancel-in-progress に pull_request）。paths で絞ったものと、下の ALLOW は除く
//   2. Template sync が PR を開くあいだの間（sleep "${SYNC_GAP_SEC:-N}"）が60秒以上
//   2b. Template sync を main への push で起こさない（直すたびに全ゲームへ写しの PR が行く。毎晩1回にまとめる）
//   2c. CI failure issue は取り消し（cancelled）の知らせでジョブを起こさない（取り消しの数だけジョブが起きる）
//   3. ゲームの QA の共通部品が、main で同じ中身（tree）の PR の QA が通っていれば重い段を飛ばす段（id: same）を持つ
// 使い方: node scripts/check-ci-load.mjs   （引数なし）
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// 理由つきの例外
const ALLOW = {
  'dependabot-automerge.yml': 'Dependabot の PR だけジョブが動き、ほかは if で実行機を使わずに飛ぶ',
};

export function callerProblems(name, caller, reusable) {
  const out = [];
  if (!/^on:\s*pull_request\s*$|^ {2}pull_request:/m.test(caller)) return out;
  if (/^ {2}pull_request:\s*\n {4}paths:/m.test(caller)) return out;
  if (ALLOW[name]) return out;
  const cancels = (t) => /concurrency:[\s\S]*?cancel-in-progress:[^\n]*pull_request/.test(t);
  if (/^concurrency:\n(?: {2}.*\n)*? {2}cancel-in-progress:[^\n]*pull_request/m.test(caller)) return out;
  if (reusable == null) return [`${name}: 呼んでいる共通部品が見つからない`];
  const jobs = (reusable.split(/^jobs:\s*$/m)[1] || '').split(/^(?= {2}[\w-]+:\s*$)/m).filter((c) => /^ {2}[\w-]+:/.test(c));
  for (const job of jobs) {
    const id = job.match(/^ {2}([\w-]+):/)[1];
    if (!/^ {4}concurrency:/m.test(job) || !cancels(job)) out.push(`${name}: 共通部品のジョブ ${id} に、PR の古い実行を止める concurrency が無い（cancel-in-progress: \${{ github.event_name == 'pull_request' }}）`);
  }
  return out;
}

export function syncGapProblems(text) {
  const m = text.match(/sleep "\$\{SYNC_GAP_SEC:-(\d+)\}"/);
  if (!m) return ['template-sync.yml: PR を開くあいだの間（sleep "${SYNC_GAP_SEC:-90}"）が無い'];
  if (Number(m[1]) < 60) return [`template-sync.yml: PR を開くあいだの間が ${m[1]} 秒。60秒以上にする`];
  if (/^on:\n(?: .*\n)*? {2}push:/m.test(text)) return ['template-sync.yml: main への push で配らない（毎晩1回まとめて配る）'];
  return [];
}

export function cancelledProblems(text) {
  const m = text.match(/contains\(fromJSON\('(\[[^\]]*\])'\), github\.event\.workflow_run\.conclusion\)/);
  return m && JSON.parse(m[1]).includes('cancelled')
    ? ['ci-failure-issue.yml: 取り消し（cancelled）の知らせでジョブを起こさない（時間切れは見回りが調べる）'] : [];
}

export function nativeListProblems(automerge, listText) {
  const want = listText.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((r) => `satou-aaaaa/${r}`).sort();
  const m = automerge.match(/head_branch == 'template-sync' && contains\(fromJSON\('(\[[^\]]*\])'\), github\.repository\)/);
  const got = m ? JSON.parse(m[1]).sort() : [];
  return JSON.stringify(want) === JSON.stringify(got) ? []
    : [`automerge.yml の写しの PR を飛ばす一覧（${got.length}本）が scripts/native-automerge.txt（${want.length}本）とちがう`];
}

export function sameTreeProblems(text) {
  return /^ {8}id: same$/m.test(text) && /steps\.same\.outputs\.skip != 'true'/.test(text)
    ? [] : ['game-qa.yml: main で同じ中身の QA を回し直さない段（id: same）が無い'];
}

function selfTest() {
  const caller = 'on:\n  pull_request:\n\njobs:\n  x:\n    uses: a/b/.github/workflows/r.yml@main\n';
  const bad = 'jobs:\n  r:\n    runs-on: x\n';
  const good = "jobs:\n  r:\n    runs-on: x\n    concurrency:\n      group: g\n      cancel-in-progress: ${{ github.event_name == 'pull_request' }}\n";
  const t = [
    [callerProblems('r.yml', caller, bad).length === 1, '共通部品に concurrency が無いと落とす'],
    [callerProblems('r.yml', caller, good).length === 0, 'あれば通す'],
    [callerProblems('r.yml', 'on:\n  pull_request:\n    paths:\n      - a\n', bad).length === 0, 'paths で絞ったものは見ない'],
    [syncGapProblems('sleep 10').length === 1, 'sleep 10 は落とす'],
    [syncGapProblems('sleep "${SYNC_GAP_SEC:-30}"').length === 1, '30秒は落とす'],
    [syncGapProblems('sleep "${SYNC_GAP_SEC:-90}"').length === 0, '90秒は通す'],
    [syncGapProblems('on:\n  push:\n    branches: [main]\nx\nsleep "${SYNC_GAP_SEC:-90}"').length === 1, 'push で配るのは落とす'],
    [cancelledProblems(`contains(fromJSON('["failure","timed_out","cancelled"]'), github.event.workflow_run.conclusion)`).length === 1, 'cancelled で起こすのは落とす'],
    [cancelledProblems(`contains(fromJSON('["failure","timed_out"]'), github.event.workflow_run.conclusion)`).length === 0, 'failure・timed_out だけは通す'],
  ];
  const ng = t.filter(([ok]) => !ok);
  for (const [, m] of ng) console.error(`✗ self-test: ${m}`);
  return ng.length === 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!selfTest()) process.exit(1);
  const probs = [];
  const tdir = 'template/.github/workflows';
  for (const f of readdirSync(tdir).filter((f) => f.endsWith('.yml'))) {
    const caller = readFileSync(join(tdir, f), 'utf8');
    const u = caller.match(/uses: satou-aaaaa\/shared-workflows\/\.github\/workflows\/([\w-]+\.yml)@main/);
    let reusable = null;
    if (u) { try { reusable = readFileSync(join('.github/workflows', u[1]), 'utf8'); } catch { /* 無い */ } }
    probs.push(...callerProblems(f, caller, reusable));
  }
  probs.push(...syncGapProblems(readFileSync('.github/workflows/template-sync.yml', 'utf8')));
  probs.push(...cancelledProblems(readFileSync('.github/workflows/ci-failure-issue.yml', 'utf8')));
  probs.push(...nativeListProblems(readFileSync('.github/workflows/automerge.yml', 'utf8'), readFileSync('scripts/native-automerge.txt', 'utf8')));
  probs.push(...sameTreeProblems(readFileSync('.github/workflows/game-qa.yml', 'utf8')));
  for (const p of probs) console.error(`✗ ${p}`);
  if (probs.length) { console.error('（incidents/2026-12-01-ci-queue-template-sync.md）'); process.exit(1); }
  console.log('✓ PR ごとの CI が同時実行の枠を無駄に使わない形（concurrency・配布の間・main の回し直し）');
}
