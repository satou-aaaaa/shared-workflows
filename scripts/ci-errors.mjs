// 赤い検査の「何で落ちたか」だけを1コマンドで取り出す（ログ全体を読まない＝Claude のトークンを使わない定型作業）。
// 使い方: node scripts/ci-errors.mjs <owner/repo> <PR番号 | ブランチ | コミットの SHA>    （gh が要る）
//         node scripts/ci-errors.mjs --self-test
// 出力: 失敗したジョブごとに、ログの `##[error]` の行（と、✗ で始まる行）だけ。無ければ「失敗なし」。
// きっかけ: 2026-12-16 PR が赤のたびに、実行 → ジョブ → ログを3回の呼び出しで掘って grep していた（同じ手順を5回以上）。
import { execFileSync } from 'node:child_process';

/** ログの文字から、原因の行だけを取る（時刻の接頭辞・色コードを外す。長すぎる行は切る） */
export function errorLines(log, max = 8) {
  const out = [];
  for (const raw of String(log).split('\n')) {
    const line = raw.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z\s?/, '').replace(/\x1b\[[0-9;]*m/g, '');
    const m = /^##\[error\](.*)$/.exec(line) ?? /^(✗.*)$/.exec(line);
    if (!m) continue;
    const t = m[1].trim();
    if (!t || /^Process completed with exit code/.test(t)) continue; // 結果だけの行は原因ではない
    out.push(t.length > 300 ? `${t.slice(0, 300)}…` : t);
    if (out.length >= max) break;
  }
  return out;
}

const gh = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

function main(repo, ref) {
  const sha = /^\d+$/.test(ref) ? JSON.parse(gh(`repos/${repo}/pulls/${ref}`)).head.sha : ref;
  const runs = JSON.parse(gh(`repos/${repo}/actions/runs?head_sha=${encodeURIComponent(sha)}&per_page=30`)).workflow_runs;
  const byBranch = runs.length ? runs : JSON.parse(gh(`repos/${repo}/actions/runs?branch=${encodeURIComponent(ref)}&per_page=10`)).workflow_runs;
  let any = false;
  for (const r of byBranch.filter((x) => x.conclusion === 'failure')) {
    const jobs = JSON.parse(gh(`repos/${repo}/actions/runs/${r.id}/jobs`)).jobs.filter((j) => j.conclusion === 'failure');
    for (const j of jobs) {
      any = true;
      let log = '';
      try { log = gh(`repos/${repo}/actions/jobs/${j.id}/logs`); } catch { log = ''; }
      const lines = errorLines(log);
      console.log(`== ${r.name} / ${j.name}（${j.html_url}）`);
      console.log(lines.length ? lines.map((l) => `  ${l}`).join('\n') : '  （ログから原因の行を取れなかった。URL を開く）');
    }
  }
  if (!any) console.log('失敗なし（実行中・待ちのものは pr-merge.mjs で見る）');
}

function selfTest() {
  const errors = [];
  const ok = (c, m) => { if (!c) errors.push(m); };
  const log = [
    '2026-12-15T18:55:49.3737601Z ##[group]Run x',
    '2026-12-15T18:55:49.3737601Z ##[error]docs/decisions/0009.md: 見出し「## 決め手」が無い',
    '2026-12-15T18:55:49.3737601Z ✗ スマホ：page.fill: Timeout 30000ms exceeded.',
    '2026-12-15T18:55:49.3763629Z ##[error]Process completed with exit code 1.',
    '##[error]' + 'あ'.repeat(400),
  ].join('\n');
  const l = errorLines(log);
  ok(l.length === 3, `原因の行の数: ${l.length}（結果だけの行を数えた・拾い漏れ）`);
  ok(l[0].startsWith('docs/decisions/0009.md'), `時刻の接頭辞が残った: ${l[0]}`);
  ok(l[1].startsWith('✗ スマホ'), '✗ の行を拾えていない');
  ok(l[2].endsWith('…') && l[2].length === 301, '長い行を切っていない');
  ok(errorLines('').length === 0 && errorLines(null).length === 0, '空のログで落ちた');
  ok(errorLines(Array(20).fill('##[error]x').join('\n')).length === 8, '上限（8行）が効いていない');
  if (errors.length) { console.error(errors.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
  console.log('ci-errors self-test ok');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2);
  if (a.includes('--self-test')) selfTest();
  else if (a.length === 2) main(a[0], a[1]);
  else { console.error('使い方: node scripts/ci-errors.mjs <owner/repo> <PR番号|ブランチ|SHA>'); process.exit(1); }
}
