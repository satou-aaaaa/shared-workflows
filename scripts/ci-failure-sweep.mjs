// 全リポジトリの開いた ci-failure の Issue を探し、そのリポジトリの見回り（CI failure issue の workflow_dispatch）を起こす（Claude は使わない）。
// きっかけ: 2026-12-01 carcassonne-research #332。test は次のコミットで緑に戻ったのに、Issue が11時間開いたままだった。
//   成功の知らせ（workflow_run の success）ではジョブを起こさず、閉じるのは各リポジトリの6時間ごとの見回り（schedule）に任せている（#530）。
//   ところが GitHub は混むと schedule の回を遅らせ・落とす（公式 Events that trigger workflows「schedule」:
//   "If the load is sufficiently high enough, some queued jobs may be dropped."）。11/27〜12/1 は1日4回のはずが2回・2時間以上遅れ、
//   12/1 02:48 UTC の回を最後に22時間1回も来なかった（全リポジトリ同じ）。incidents/2026-12-02-ci-failure-issue-left-open.md
// ここでは schedule だけに頼らず、shared-workflows の main への push（1日に何回もある）でも起こす（ci-failure-sweep.yml）。
// 実行機を無駄に使わないよう、起こすのは「開いた Issue があり、その見回りが MIN_AGE_H 時間以上動いていない」リポジトリだけ。
// 使い方: GH_TOKEN=<全リポジトリの Actions を起こせる鍵> OWNER=satou-aaaaa node scripts/ci-failure-sweep.mjs
//         node scripts/ci-failure-sweep.mjs --self-test   （決め方だけを調べる。Lint）
import { makeApi, searchIssues } from './gh-api.mjs';

// shared-workflows 自身の見回りは watch-failures.yml。ほかは各リポジトリの呼び出し側 ci-failure-issue.yml
export const sweepFile = (repo) => (repo === 'shared-workflows' ? 'watch-failures.yml' : 'ci-failure-issue.yml');

// issues: [{repo}]・lastSweep: { repo: ISO 時刻 | null }。起こすリポジトリの名前を返す
export function pickRepos(issues, lastSweep, now, minAgeH) {
  const repos = [...new Set(issues.map((i) => i.repo))].sort();
  return repos.filter((r) => {
    const t = lastSweep[r];
    return !t || now - Date.parse(t) >= minAgeH * 3600 * 1000;
  });
}

function selfTest() {
  const now = Date.parse('2026-12-02T01:00:00Z');
  const issues = [{ repo: 'b' }, { repo: 'a' }, { repo: 'b' }, { repo: 'c' }];
  const got = pickRepos(issues, { a: '2026-12-01T23:30:00Z', b: '2026-12-01T20:00:00Z', c: null }, now, 3);
  const want = ['b', 'c'];
  if (JSON.stringify(got) !== JSON.stringify(want)) { console.error(`✗ ci-failure-sweep: ${JSON.stringify(got)} を返した（${JSON.stringify(want)} のはず）`); process.exit(1); }
  if (sweepFile('shared-workflows') !== 'watch-failures.yml' || sweepFile('x') !== 'ci-failure-issue.yml') { console.error('✗ ci-failure-sweep: 見回りのファイル名'); process.exit(1); }
  console.log('✓ ci-failure-sweep の決め方');
}

async function main() {
  const owner = process.env.OWNER || 'satou-aaaaa';
  const minAgeH = Number(process.env.MIN_AGE_H || 3);
  const token = process.env.GH_TOKEN || '';
  if (!token) { console.error('::error::GH_TOKEN が空（環境 template-sync の TEMPLATE_SYNC_TOKEN）'); process.exit(1); }
  const api = makeApi(token);
  const issues = await searchIssues(api, `user:${owner} label:ci-failure is:issue is:open`, 'issue');
  const lastSweep = {};
  for (const repo of [...new Set(issues.map((i) => i.repo))]) {
    const j = await api(`repos/${owner}/${repo}/actions/workflows/${sweepFile(repo)}/runs?per_page=20`, { nullOn404: true });
    const runs = (j?.workflow_runs || []).filter((r) => r.event === 'schedule' || r.event === 'workflow_dispatch');
    lastSweep[repo] = runs[0]?.created_at || null;
  }
  const pick = pickRepos(issues, lastSweep, Date.now(), minAgeH);
  console.log(`開いた ci-failure の Issue ${issues.length} 件（${Object.keys(lastSweep).length} 本）。見回りを起こす: ${pick.join(' ') || 'なし'}`);
  let failed = 0;
  for (const repo of pick) {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/workflows/${sweepFile(repo)}/dispatches`, {
      method: 'POST',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ref: 'main' }),
      signal: AbortSignal.timeout(30000),
    });
    if (res.status === 204) { console.log(`✓ ${repo}: 見回りを起こした`); continue; }
    failed++;
    console.log(`::warning::${repo}: 見回りを起こせなかった（${res.status}）。鍵に Actions の書き込みが要る・呼び出し側に workflow_dispatch が要る`);
  }
  // 1本も起こせないなら鍵の権限の問題。ジョブを赤にして Watch failures の Issue にする（黙って何もしない状態にしない）
  if (pick.length && failed === pick.length) { console.error('::error::どのリポジトリの見回りも起こせなかった（鍵 TEMPLATE_SYNC_TOKEN に Actions: Read and write があるか）'); process.exit(1); }
}

if (process.argv.includes('--self-test')) selfTest();
else await main();
