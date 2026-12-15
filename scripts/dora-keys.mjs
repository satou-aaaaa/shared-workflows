// DORA の4つの指標のうち、GitHub の PR だけから分かるものを出す（Claude は使わない。どの AI でも人でも使える）。
// 使い方: GH_TOKEN=... REPOS="a b c" node scripts/dora-keys.mjs   → Markdown を標準出力へ
//         node scripts/dora-keys.mjs --self-test
// 出すもの（直近 DAYS 日、既定 28）: マージ数（＝出す頻度の代わり）・PR を作ってからマージまでの時間の中央値と p90（変更のリードタイムの代わり）・
//   「直し」の割合（題が 直す・fix・revert・hotfix・再発防止 を含むPR。変更の失敗率の代わり。目安であって正確ではない）。
// 本番に出した回数・出すのに失敗した割合・復旧時間は、Deploy のワークフロー（既定 deploy.yml。DEPLOY_WORKFLOW で変える）の実行から出す
//   （2026-12-15 追加。有料サービスは main への push で Deploy が動く。無いリポジトリは表に出さない）。
//   復旧時間＝失敗が続いたとき、最初の失敗の始まりから次の成功の終わりまで（中央値）。
// 出典: DORA「Software delivery performance metrics」https://dora.dev/guides/dora-metrics-four-keys/ （指標は1つのアプリを時間で追うもの。チームどうしの比べには使わない）
import { makeApi, pool } from './gh-api.mjs';

const FIX = /直[すし]|修正|fix|revert|hotfix|再発防止|不具合/i;

export const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] : null);
export const p90 = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.ceil(xs.length * 0.9) - 1)] : null);
export const hours = (ms) => (ms == null ? '—' : (ms / 3600e3).toFixed(1));

// PR の一覧 [{title, created_at, merged_at}] から1つのリポジトリの数字を作る（純粋。試験しやすいように分ける）
export function summarize(prs, sinceMs) {
  const merged = prs.filter((p) => p.merged_at && Date.parse(p.merged_at) >= sinceMs);
  const lead = merged.map((p) => Date.parse(p.merged_at) - Date.parse(p.created_at));
  const fixes = merged.filter((p) => FIX.test(p.title || '')).length;
  return { merged: merged.length, leadMedian: median(lead), leadP90: p90(lead), fixes, fixRate: merged.length ? fixes / merged.length : null };
}

// Deploy の実行の一覧 [{conclusion, created_at, updated_at}] から本番に出した回数などを作る（純粋）。
// 成功・失敗だけを数える（cancelled・skipped は数えない）。古い順に見て、失敗の連なりは1回の障害として数える。
export function summarizeDeploys(runs, sinceMs) {
  const rs = runs
    .filter((r) => (r.conclusion === 'success' || r.conclusion === 'failure') && Date.parse(r.created_at) >= sinceMs)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const ok = rs.filter((r) => r.conclusion === 'success').length;
  const ng = rs.length - ok;
  const rec = [];
  let since = null;
  for (const r of rs) {
    if (r.conclusion === 'failure') { if (since == null) since = Date.parse(r.created_at); }
    else if (since != null) { rec.push(Date.parse(r.updated_at) - since); since = null; }
  }
  return { deploys: ok, failed: ng, failRate: rs.length ? ng / rs.length : null, recovMedian: median(rec), openFailure: since != null };
}

export function deployTable(rows) {
  const head = '| リポジトリ | 本番に出した回数 | 失敗 | 失敗の割合 | 復旧時間 中央値(時間) | いま失敗のまま |\n| --- | ---: | ---: | ---: | ---: | --- |';
  const lines = rows.map((r) => `| ${r.repo} | ${r.deploys} | ${r.failed} | ${r.failRate == null ? '—' : Math.round(r.failRate * 100) + '%'} | ${hours(r.recovMedian)} | ${r.openFailure ? 'はい' : 'いいえ'} |`);
  return [head, ...lines].join('\n');
}

export function table(rows) {
  const head = '| リポジトリ | マージ数 | リードタイム 中央値(時間) | p90(時間) | 直しの割合 |\n| --- | ---: | ---: | ---: | ---: |';
  const lines = rows.map((r) => `| ${r.repo} | ${r.merged} | ${hours(r.leadMedian)} | ${hours(r.leadP90)} | ${r.fixRate == null ? '—' : Math.round(r.fixRate * 100) + '%'} |`);
  return [head, ...lines].join('\n');
}

function selfTest() {
  const t = (s) => Date.parse(s);
  const prs = [
    { title: '足す', created_at: '2026-12-01T00:00:00Z', merged_at: '2026-12-01T02:00:00Z' },
    { title: '不具合を直す', created_at: '2026-12-02T00:00:00Z', merged_at: '2026-12-02T10:00:00Z' },
    { title: '古い', created_at: '2026-10-01T00:00:00Z', merged_at: '2026-10-01T01:00:00Z' },
    { title: '閉じただけ', created_at: '2026-12-03T00:00:00Z', merged_at: null },
  ];
  const s = summarize(prs, t('2026-11-20T00:00:00Z'));
  const ok = s.merged === 2 && s.fixes === 1 && s.fixRate === 0.5 && s.leadMedian === 2 * 3600e3 && s.leadP90 === 10 * 3600e3
    && median([]) === null && summarize([], 0).fixRate === null && hours(3600e3) === '1.0'
    && table([{ repo: 'a', ...s }]).includes('| a | 2 | 2.0 | 10.0 | 50% |');
  const dep = summarizeDeploys([
    { conclusion: 'success', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:05:00Z' },
    { conclusion: 'failure', created_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-02T00:05:00Z' },
    { conclusion: 'failure', created_at: '2026-12-02T01:00:00Z', updated_at: '2026-12-02T01:05:00Z' },
    { conclusion: 'cancelled', created_at: '2026-12-02T02:00:00Z', updated_at: '2026-12-02T02:01:00Z' },
    { conclusion: 'success', created_at: '2026-12-02T03:00:00Z', updated_at: '2026-12-02T03:10:00Z' },
    { conclusion: 'success', created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:05:00Z' },
    { conclusion: 'failure', created_at: '2026-12-05T00:00:00Z', updated_at: '2026-12-05T00:05:00Z' },
  ], t('2026-11-20T00:00:00Z'));
  const depOk = dep.deploys === 2 && dep.failed === 3 && dep.failRate === 0.6 && dep.recovMedian === 3 * 3600e3 + 10 * 60e3
    && dep.openFailure === true && summarizeDeploys([], 0).failRate === null
    && deployTable([{ repo: 'a', ...dep }]).includes('| a | 2 | 3 | 60% | 3.2 | はい |');
  if (!ok || !depOk) { console.error('✗ dora-keys の自己検査が落ちた', s, dep); process.exit(1); }
  console.log('✓ dora-keys self-test');
}

async function main() {
  if (process.argv.includes('--self-test')) return selfTest();
  const owner = process.env.OWNER || 'satou-aaaaa';
  const repos = (process.env.REPOS || '').split(/\s+/).filter(Boolean);
  const days = Number(process.env.DAYS || 28);
  if (!repos.length) { console.error('✗ REPOS（空白区切り）を渡す'); process.exit(1); }
  const sinceMs = Date.now() - days * 86400e3;
  const api = makeApi();
  const rows = [];
  await pool(repos, 4, async (repo) => {
    const prs = [];
    for (let page = 1; page <= 10; page++) {
      const j = await api(`repos/${owner}/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${page}`);
      prs.push(...j);
      if (j.length < 100 || Date.parse(j[j.length - 1].updated_at) < sinceMs) break;
    }
    rows.push({ repo, ...summarize(prs, sinceMs) });
  });
  rows.sort((a, b) => a.repo.localeCompare(b.repo));
  // Deploy の実行（無いリポジトリは 404 → 表に出さない）
  const wf = process.env.DEPLOY_WORKFLOW || 'deploy.yml';
  const drows = [];
  await pool(repos, 4, async (repo) => {
    const j = await api(`repos/${owner}/${repo}/actions/workflows/${wf}/runs?branch=main&status=completed&per_page=100`, { nullOn404: true });
    if (j && j.workflow_runs) drows.push({ repo, ...summarizeDeploys(j.workflow_runs, sinceMs) });
  });
  drows.sort((a, b) => a.repo.localeCompare(b.repo));
  const dep = drows.length ? `\n\n## 本番に出した回数・失敗・復旧（${wf} の実行から）\n\n${deployTable(drows)}\n\n失敗は支払い上限などで始まらなかった実行も含む。連なった失敗は1回の障害として復旧時間を数える。` : '';
  console.log(`## DORA の指標（PR から。直近 ${days} 日）\n\n${table(rows)}\n\n直しの割合は題の言葉からの目安。${dep}`);
}
main();
