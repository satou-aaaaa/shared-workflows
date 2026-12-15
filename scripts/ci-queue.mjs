// CI が「待ち」で止まっているのを見つけて原因を分け、起こし直す（Claude のトークンを使わない定型作業）。
// 使い方:
//   node scripts/ci-queue.mjs stuck <owner/repo>... [--min 15]    待ち・実行中が --min 分を超えた実行を、原因つきで並べる
//   node scripts/ci-queue.mjs stuck --services [--min 15]          services.txt の全サービス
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

export function diagnose({ ageMin, labels = [], status, queuedCount = 1 }) {
  const self = labels.includes('self-hosted');
  if (status === 'in_progress') return ageMin > 60 ? '実行が長い（ジョブの中身が止まっている。ログを見る）' : '実行中';
  if (self) return 'PC ランナー待ち（PC・WSL が止まっていないか。watchdog を見る）';
  if (queuedCount >= 20) return '同時枠待ち（queued が多い。回数を減らす）';
  return 'Actions が起動していない（支払い上限・承認待ち。vars.CI_RUNNER で PC に切り替える）';
}

const gh = (args, input) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
const json = (args) => JSON.parse(gh(args));

function stuck(repos, min) {
  let n = 0;
  for (const repo of repos) {
    let runs = [];
    try {
      for (const st of ['queued', 'in_progress']) runs.push(...json([`repos/${repo}/actions/runs?status=${st}&per_page=50`]).workflow_runs);
    } catch (e) { console.log(`${repo}: 読めなかった（${String(e.message).split('\n')[0].slice(0, 80)}）`); continue; }
    const queuedCount = runs.filter((r) => r.status === 'queued').length;
    for (const r of runs) {
      const ageMin = Math.round((Date.now() - Date.parse(r.run_started_at || r.created_at)) / 60000);
      if (ageMin < min) continue;
      let labels = [];
      try { labels = json([`repos/${repo}/actions/runs/${r.id}/jobs?per_page=30`]).jobs.flatMap((j) => j.labels || []); } catch { /* ラベルが読めなくても出す */ }
      console.log(`${repo} #${r.id} ${r.name} ${r.status} ${ageMin}分 → ${diagnose({ ageMin, labels, status: r.status, queuedCount })}`);
      n++;
    }
  }
  console.log(n ? `${n} 件が ${min} 分を超えている` : `${min} 分を超えた待ちは無い`);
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
  if (bad) process.exit(1);
  console.log(`ci-queue: ${cases.length} 件 OK`);
}

if (process.argv[1]?.endsWith('ci-queue.mjs')) {
  const a = process.argv.slice(2);
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const pos = a.filter((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--') && a[i - 1] !== '--services'));
  const [cmd, ...rest] = pos;
  const repoOk = (r) => /^[\w.-]+\/[\w.-]+$/.test(r || '');
  if (a.includes('--self-test')) selfTest();
  else if (cmd === 'stuck') {
    const repos = a.includes('--services')
      ? readFileSync('services.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((r) => `satou-aaaaa/${r}`)
      : rest;
    if (!repos.length || !repos.every(repoOk)) { console.error('使い方: stuck <owner/repo>... | --services'); process.exit(64); }
    stuck(repos, Number(opt('--min', 15)));
  } else if (cmd === 'rerun' && repoOk(rest[0]) && /^\d+$/.test(rest[1] || '')) {
    gh(['-X', 'POST', `repos/${rest[0]}/actions/runs/${rest[1]}/rerun-failed-jobs`]);
    console.log('失敗したジョブをやり直した（1回だけ。また赤なら原因を直す）');
  } else if (cmd === 'dispatch' && repoOk(rest[0]) && /^[\w.-]+\.ya?ml$/.test(rest[1] || '')) {
    gh(['-X', 'POST', `repos/${rest[0]}/actions/workflows/${rest[1]}/dispatches`, '-f', `ref=${opt('--ref', 'main')}`]);
    console.log(`${rest[1]} を ${opt('--ref', 'main')} で起こした`);
  } else { console.error('使い方は先頭のコメントを見る'); process.exit(64); }
}
