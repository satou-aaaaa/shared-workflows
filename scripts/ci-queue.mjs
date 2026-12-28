// CI が「待ち」で止まっているのを見つけて原因を分け、起こし直す（Claude のトークンを使わない定型作業）。
// 使い方:
//   node scripts/ci-queue.mjs stuck <owner/repo>... [--min 15]    待ち・実行中が --min 分を超えた実行を、原因つきで並べる
//   node scripts/ci-queue.mjs stuck --services [--min 15]          services.txt の全サービス
//   node scripts/ci-queue.mjs stuck --private --min 45 --issue <owner/repo>
//        repos.txt の非公開リポジトリ全部を見て、45分を超えて queued のままの実行があれば Issue「CI が待ちのまま」を立てる（無ければ閉じる）。
//        PC が止まっていても動くよう、公開リポジトリの Actions（queue-watch.yml・30分ごと・無料）から回す（incidents/2026-12-29-runner-paused-left-on.md）
//   node scripts/ci-queue.mjs rerun <owner/repo> <実行ID>          失敗したジョブだけやり直す（1回だけ。pr.md 3.）
//   node scripts/ci-queue.mjs dispatch <owner/repo> <workflow.yml> [--ref main]   Deploy・Staging などを手で起こす
//   node scripts/ci-queue.mjs --self-test
// 原因の分け方（待ちの理由で直し方が違う。ci-budget.md）:
//   PC ランナー待ち  : ジョブのラベルが self-hosted で queued → PC・WSL の再起動で止まっていないか（watchdog）
//   Actions 起動せず : GitHub のランナーのジョブが1つも始まらず長く queued → 支払い上限・同時枠。vars.CI_RUNNER の切り替えを見る
//   同時枠待ち       : 同じ時間に queued が多い → 同時20枠。回数を減らす（ci-speedup.md）
//   実行が長い       : in_progress のまま長い → ジョブの中身が止まっている（ログを見る）
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readRepos } from './repos.mjs';

export function diagnose({ ageMin, labels = [], status, queuedCount = 1 }) {
  const self = labels.includes('self-hosted');
  if (status === 'in_progress') return ageMin > 60 ? '実行が長い（ジョブの中身が止まっている。ログを見る）' : '実行中';
  if (self) return 'PC ランナー待ち（PC・WSL が止まっていないか。watchdog を見る）';
  if (queuedCount >= 20) return '同時枠待ち（queued が多い。回数を減らす）';
  return 'Actions が起動していない（支払い上限・承認待ち。vars.CI_RUNNER で PC に切り替える）';
}

const gh = (args, input) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
const json = (args) => JSON.parse(gh(args));

export function stuck(repos, min) {
  let n = 0;
  const found = []; // queued のまま min 分を超えたもの
  const unread = [];
  for (const repo of repos) {
    let runs = [];
    try {
      for (const st of ['queued', 'in_progress']) runs.push(...json([`repos/${repo}/actions/runs?status=${st}&per_page=50`]).workflow_runs);
    } catch (e) { console.log(`${repo}: 読めなかった（${String(e.message).split('\n')[0].slice(0, 80)}）`); unread.push(repo); continue; }
    const queuedCount = runs.filter((r) => r.status === 'queued').length;
    for (const r of runs) {
      const ageMin = Math.round((Date.now() - Date.parse(r.run_started_at || r.created_at)) / 60000);
      if (ageMin < min) continue;
      let labels = [];
      try { labels = json([`repos/${repo}/actions/runs/${r.id}/jobs?per_page=30`]).jobs.flatMap((j) => j.labels || []); } catch { /* ラベルが読めなくても出す */ }
      console.log(`${repo} #${r.id} ${r.name} ${r.status} ${ageMin}分 → ${diagnose({ ageMin, labels, status: r.status, queuedCount })}`);
      if (r.status === 'queued') found.push({ repo, id: r.id, name: r.name, ageMin, why: diagnose({ ageMin, labels, status: r.status, queuedCount }) });
      n++;
    }
  }
  console.log(n ? `${n} 件が ${min} 分を超えている` : `${min} 分を超えた待ちは無い`);
  return { found, unread };
}

// Issue の本文（待ちが無ければ null）。PC ランナー待ちが混じるときは、PAUSED を最初に見るよう書く
export function alertBody(found, min) {
  if (!found.length) return null;
  const byRepo = {};
  for (const f of found) (byRepo[f.repo] ||= []).push(f);
  const lines = Object.entries(byRepo).map(([repo, fs]) => `- ${repo}: ${fs.length}件（いちばん長い待ち ${Math.max(...fs.map((f) => f.ageMin))}分。${fs[0].why}）`);
  const pc = found.some((f) => /PC ランナー/.test(f.why));
  return `非公開リポジトリの CI が ${min} 分を超えて queued のままです。\n\n${lines.join('\n')}\n\n${pc ? '**まず PC を見る**：`E:\\actions-runner\\PAUSED` が付いていないか（付いていると watchdog・runner-guard は何も起こさない。消す＝start-runners.cmd）、PC がスリープ・WSL 停止になっていないか。手順は routines/ci-budget.md「自前ランナー」。\n' : '支払い上限・同時枠の可能性。routines/ci-budget.md を見る。\n'}\n待ちが無くなれば、この Issue は自動で閉じます。`;
}

function raise(issueRepo, title, body) {
  const env = { ...process.env, GH_TOKEN: process.env.GH_ISSUE_TOKEN || process.env.GH_TOKEN };
  const run = (a) => execFileSync('gh', a, { encoding: 'utf8', env }).trim();
  const open = run(['issue', 'list', '-R', issueRepo, '--state', 'open', '--search', `"${title}" in:title`, '--json', 'number,title', '--jq', `.[] | select(.title == "${title}") | .number`]).split('\n')[0];
  if (body) { if (open) run(['issue', 'edit', open, '-R', issueRepo, '--body', body]); else run(['issue', 'create', '-R', issueRepo, '--title', title, '--body', body]); }
  else if (open) run(['issue', 'close', open, '-R', issueRepo, '--comment', '待ちが無くなったので閉じます']);
}

function selfTest() {
  const cases = [
    [{ ageMin: 30, labels: ['self-hosted', 'linux'], status: 'queued' }, /PC ランナー/],
    [{ ageMin: 30, labels: ['ubuntu-latest'], status: 'queued' }, /起動していない/],
    [{ ageMin: 30, labels: ['ubuntu-latest'], status: 'queued', queuedCount: 25 }, /同時枠/],
    [{ ageMin: 90, labels: [], status: 'in_progress' }, /長い/],
    [{ ageMin: 5, labels: [], status: 'in_progress' }, /実行中/],
  ];
  let bad = 0;
  for (const [i, re] of cases) if (!re.test(diagnose(i))) { bad++; console.error('✗', JSON.stringify(i)); }
  const f = [{ repo: 'satou-aaaaa/a', ageMin: 50, why: 'PC ランナー待ち（x）' }];
  if (alertBody([], 45) !== null) { bad++; console.error('✗ 待ちが無いのに本文が出た'); }
  const b = alertBody(f, 45);
  if (!b || !/PAUSED/.test(b) || !/satou-aaaaa\/a: 1件/.test(b)) { bad++; console.error('✗ PC 待ちの本文に PAUSED の案内か件数が無い'); }
  if (/PAUSED/.test(alertBody([{ repo: 'r', ageMin: 60, why: 'Actions が起動していない' }], 45))) { bad++; console.error('✗ PC 待ちでないのに PAUSED を案内した'); }
  if (bad) process.exit(1);
  console.log(`ci-queue: ${cases.length + 3} 件 OK`);
}

if (process.argv[1]?.endsWith('ci-queue.mjs')) {
  const a = process.argv.slice(2);
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const pos = a.filter((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--') && a[i - 1] !== '--services'));
  const [cmd, ...rest] = pos;
  const repoOk = (r) => /^[\w.-]+\/[\w.-]+$/.test(r || '');
  if (a.includes('--self-test')) selfTest();
  else if (cmd === 'stuck') {
    const repos = a.includes('--private')
      ? readRepos().filter((r) => r.kind === 'private').map((r) => `satou-aaaaa/${r.name}`)
      : a.includes('--services')
      ? readFileSync('services.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((r) => `satou-aaaaa/${r}`)
      : rest;
    if (!repos.length || !repos.every(repoOk)) { console.error('使い方: stuck <owner/repo>... | --services'); process.exit(64); }
    const min = Number(opt('--min', 15));
    const { found, unread } = stuck(repos, min);
    if (a.includes('--issue')) {
      // 読めたものが無いときは「待ちが無い」と言わず失敗にする（鍵が無い・権限が無いときに黙って閉じない）
      if (unread.length === repos.length) { console.error('✗ 1つも読めなかった（鍵と権限を確かめる）'); process.exit(1); }
      raise(opt('--issue'), opt('--title', 'CI が待ちのまま（非公開リポジトリ）'), alertBody(found, min));
    }
  } else if (cmd === 'rerun' && repoOk(rest[0]) && /^\d+$/.test(rest[1] || '')) {
    gh(['-X', 'POST', `repos/${rest[0]}/actions/runs/${rest[1]}/rerun-failed-jobs`]);
    console.log('失敗したジョブをやり直した（1回だけ。また赤なら原因を直す）');
  } else if (cmd === 'dispatch' && repoOk(rest[0]) && /^[\w.-]+\.ya?ml$/.test(rest[1] || '')) {
    gh(['-X', 'POST', `repos/${rest[0]}/actions/workflows/${rest[1]}/dispatches`, '-f', `ref=${opt('--ref', 'main')}`]);
    console.log(`${rest[1]} を ${opt('--ref', 'main')} で起こした`);
  } else { console.error('使い方は先頭のコメントを見る'); process.exit(64); }
}
