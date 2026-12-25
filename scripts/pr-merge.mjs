// PR を「マージしてよいか」を1コマンドで判定し、よければ squash マージする（Claude のトークンを使わない定型作業）。
// 使い方:
//   node scripts/pr-merge.mjs <owner/repo> <PR番号>                     判定だけ
//   node scripts/pr-merge.mjs <owner/repo> <PR番号> --merge            緑ならマージ（下書きなら先に解除）
//   node scripts/pr-merge.mjs <owner/repo> <PR番号> --local-green "pytest 120件 全部緑"
//        Actions が始まらない（支払い上限など）ときだけ、手元のテスト結果を PR に書いてマージする（routines/pr.md 5.）
//   node scripts/pr-merge.mjs --self-test
// 終了コード: 0 マージしてよい（--merge ならマージ済み）／1 だめ（赤・未解決の指摘・衝突）／2 待ち（検査が実行中）／3 Actions が始まっていない
// きっかけ: pr.md 5. の「head の SHA を控える→レビューのスレッドを読む→SHA つきでマージ」を毎回手で書いていた。
//   手で書くと抜ける（2026-11-01 roppo-merged-before-review）ので、決まった順番をここに固定する。
// 失敗の見分け（赤の原因を先に分ける。CI の再実行で直るものと、コードを直すものを混ぜない）:
//   failure/timed_out → コード（または検査）の失敗: 手元で再現して直す
//   cancelled → 取り消し（同じ PR の新しい push で取り消された等）: 最新の head の実行を見る。再実行で足りることが多い
//   startup_failure/action_required → 動き出せていない（支払い・承認待ち）: コードの赤ではない
import { execFileSync } from 'node:child_process';

const BAD = new Set(['failure', 'timed_out']);
const NOT_STARTED = new Set(['startup_failure', 'action_required']);
const OK = new Set(['success', 'skipped', 'neutral']);
export const SETTLE_SEC = 90;

// 判定（副作用なし）。入力: { draft, mergeable, runs:[{name,status,conclusion}], unresolved:数, ageMin:PR の経過分, localGreen:文字 }
export function judge({ draft = false, mergeable = true, runs = [], unresolved = 0, ageMin = 99, localGreen = '', sinceLastDoneSec = 999 }) {
  const why = [];
  const bad = runs.filter((r) => r.status === 'completed' && BAD.has(r.conclusion));
  const stuck = runs.filter((r) => r.status === 'completed' && NOT_STARTED.has(r.conclusion));
  const cancelled = runs.filter((r) => r.status === 'completed' && r.conclusion === 'cancelled');
  const running = runs.filter((r) => r.status !== 'completed');
  if (mergeable === false) why.push('衝突している（pr.md 4.）');
  if (unresolved > 0) why.push(`未解決のレビューが ${unresolved} 件`);
  if (bad.length) why.push(`赤: ${bad.map((r) => r.name).join(', ')}（手元で再現して直す）`);
  if (why.length) return { code: 1, verdict: 'NG', why };
  if (running.length) return { code: 2, verdict: 'WAIT', why: [`実行中 ${running.length} 件: ${running.map((r) => r.name).join(', ')}`] };
  if (cancelled.length) return { code: 2, verdict: 'WAIT', why: [`取り消し ${cancelled.length} 件（新しい push に置き換わったか、再実行が要る）: ${cancelled.map((r) => r.name).join(', ')}`] };
  const none = runs.length === 0 || stuck.length === runs.length;
  if (none) {
    if (ageMin < 5) return { code: 2, verdict: 'WAIT', why: ['検査がまだ始まっていない（5分待つ）'] };
    if (localGreen) return { code: 0, verdict: 'OK-LOCAL', why: [`Actions が始まっていない。手元のテスト緑でマージ: ${localGreen}`] };
    return { code: 3, verdict: 'NOT-STARTED', why: ['Actions が始まっていない（支払い上限・承認待ちなど）。手元のテストを回し --local-green "結果" を付ける'] };
  }
  if (!runs.every((r) => OK.has(r.conclusion) || NOT_STARTED.has(r.conclusion))) return { code: 1, verdict: 'NG', why: ['見慣れない結果がある'] };
  // 再利用ワークフローの後続のジョブ（design-doc など）は、前のジョブが終わってから check-runs に現れる。
  // 最後の検査が終わってから SETTLE_SEC 秒は、後続が出てくるのを待つ（2026-12-22 yosoku-game #77：check が緑になった直後にマージし、あとで design-doc が赤く現れた）
  if (sinceLastDoneSec < SETTLE_SEC) return { code: 2, verdict: 'WAIT', why: [`最後の検査が終わってから ${Math.round(sinceLastDoneSec)} 秒。後から現れる検査があるかもしれないので ${SETTLE_SEC} 秒待つ`] };
  return { code: 0, verdict: 'OK', why: [`検査 ${runs.length} 件すべて緑・未解決の指摘なし`] };
}

// 赤（failure）の実行が「コードの失敗」でなく「Actions が始まれなかった」ものかを、ジョブの注記で見分ける。
// 支払い上限・使用上限で始まれなかったジョブは、conclusion が failure で、注記に下の文が出る（startup_failure にならない）。
// 見分けずに「全部 Actions のせい」と読むと、本物の赤を手元の試験だけでマージする（2026-12-22 teigaku-hyoka #91〜#103 の13本）。
// 見分けずに「全部コードの赤」と読むと、支払い上限のときに手元の試験でマージする道が閉じる（2026-12-25 ops-backup #114 が NG になった）。
export const PAYMENT_RE = /recent account payments have failed|spending limit needs to be increased|account is locked due to a billing issue/i;
export function blockedByBilling(annotationMessages) {
  const list = annotationMessages ?? [];
  return list.length > 0 && list.every((m) => PAYMENT_RE.test(String(m)));
}

function gh(args, input) {
  return execFileSync('gh', ['api', ...args], { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
}
const json = (args) => JSON.parse(gh(args));

function main(argv) {
  const merge = argv.includes('--merge');
  const li = argv.indexOf('--local-green');
  const localGreen = li >= 0 ? argv[li + 1] || '' : '';
  const pos = argv.filter((a, i) => !a.startsWith('--') && !(li >= 0 && i === li + 1));
  const [repo, num] = pos;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !/^\d+$/.test(num || '')) {
    console.error('使い方: node scripts/pr-merge.mjs <owner/repo> <PR番号> [--merge] [--local-green "結果"]');
    process.exit(64);
  }
  const pr = json([`repos/${repo}/pulls/${num}`]);
  if (pr.merged) { console.log('すでにマージ済み'); return 0; }
  if (pr.state !== 'open') { console.log('閉じている（マージされていない）'); return 1; }
  const sha = pr.head.sha;
  const runs = json([`repos/${repo}/commits/${sha}/check-runs?per_page=100`]).check_runs.map((r) => ({ id: r.id, name: r.name, status: r.status, conclusion: r.conclusion, doneAt: r.completed_at }));
  // 赤の実行は注記を読み、支払い上限だけで始まれなかったものは「始まっていない」に数える（本物の赤は赤のまま）
  for (const r of runs) {
    if (r.status !== 'completed' || !BAD.has(r.conclusion)) continue;
    try {
      const ann = json([`repos/${repo}/check-runs/${r.id}/annotations`]);
      if (blockedByBilling(ann.map((a) => a.message))) r.conclusion = 'startup_failure';
    } catch { /* 読めなければ赤のまま（安全側） */ }
  }
  let unresolved = 0;
  try {
    const th = json([`repos/${repo}/pulls/${num}/ccr/review_threads`]);
    unresolved = (Array.isArray(th) ? th : th.threads || []).filter((t) => t.isResolved === false || t.is_resolved === false).length;
  } catch (e) {
    console.error('レビューのスレッドを読めなかった（マージしない）:', String(e.message).split('\n')[0]);
    return 1;
  }
  const ageMin = (Date.now() - Date.parse(pr.created_at)) / 60000;
  const last = Math.max(0, ...runs.map((r) => Date.parse(r.doneAt || '') || 0));
  const sinceLastDoneSec = last ? (Date.now() - last) / 1000 : 999;
  const j = judge({ draft: pr.draft, mergeable: pr.mergeable, runs, unresolved, ageMin, localGreen, sinceLastDoneSec });
  console.log(`${repo}#${num} head=${sha.slice(0, 7)} → ${j.verdict}\n  ${j.why.join('\n  ')}`);
  if (j.code !== 0 || !merge) return j.code;
  if (pr.draft) gh(['-X', 'POST', `repos/${repo}/pulls/${num}/ccr/ready_for_review`]);
  if (localGreen) gh(['-X', 'POST', `repos/${repo}/issues/${num}/comments`, '-f', `body=手元のテスト結果（Actions が始まらないため）: ${localGreen}\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_`]);
  gh(['-X', 'PUT', `repos/${repo}/pulls/${num}/merge`, '-f', 'merge_method=squash', '-f', `sha=${sha}`]);
  console.log('squash マージした');
  return 0;
}

function selfTest() {
  const ok = { name: 'a', status: 'completed', conclusion: 'success' };
  const cases = [
    [{ runs: [ok] }, 0, 'OK'],
    [{ runs: [ok, { name: 'b', status: 'completed', conclusion: 'failure' }] }, 1, 'NG'],
    [{ runs: [ok], unresolved: 1 }, 1, 'NG'],
    [{ runs: [ok], mergeable: false }, 1, 'NG'],
    [{ runs: [ok, { name: 'b', status: 'in_progress', conclusion: null }] }, 2, 'WAIT'],
    [{ runs: [ok, { name: 'b', status: 'completed', conclusion: 'cancelled' }] }, 2, 'WAIT'],
    [{ runs: [], ageMin: 1 }, 2, 'WAIT'],
    [{ runs: [], ageMin: 30 }, 3, 'NOT-STARTED'],
    [{ runs: [{ name: 'x', status: 'completed', conclusion: 'startup_failure' }], ageMin: 30 }, 3, 'NOT-STARTED'],
    [{ runs: [], ageMin: 30, localGreen: '120件緑' }, 0, 'OK-LOCAL'],
    [{ runs: [], ageMin: 30, localGreen: '緑', unresolved: 2 }, 1, 'NG'],
    [{ runs: [ok, { name: 's', status: 'completed', conclusion: 'skipped' }] }, 0, 'OK'],
    [{ runs: [ok], sinceLastDoneSec: 20 }, 2, 'WAIT'], // 終わった直後は、後から現れる検査を待つ
    [{ runs: [ok], sinceLastDoneSec: 91 }, 0, 'OK'],
  ];
  let bad = 0;
  for (const [inp, code, verdict] of cases) {
    const r = judge(inp);
    if (r.code !== code || r.verdict !== verdict) { bad++; console.error('✗', JSON.stringify(inp), '→', r.verdict, r.code); }
  }
  const pay = 'The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the Billing & plans section';
  const billing = [
    [[pay], true, '支払い上限の注記だけなら、始まれなかったもの'],
    [[pay, '##[error]Process completed with exit code 1'], false, '本物の失敗の注記が混ざれば赤'],
    [[], false, '注記が無ければ赤（安全側）'],
    [['AssertionError: expected 1'], false, '試験の失敗は赤'],
  ];
  for (const [msgs, want, why] of billing) if (blockedByBilling(msgs) !== want) { bad++; console.error('✗ blockedByBilling:', why); }
  if (bad) process.exit(1);
  console.log(`pr-merge: ${cases.length + billing.length} 件 OK`);
}

if (process.argv[1]?.endsWith('pr-merge.mjs')) {
  if (process.argv.includes('--self-test')) selfTest();
  else process.exit(main(process.argv.slice(2)));
}
