#!/usr/bin/env node
// 全リポジトリの GitHub Actions が「ちゃんと動き続けているか」を機械で見張る（Claude は使わない。どの AI でも人でも使える）。
// 人が気づく前に、次の「静かな故障」を見つけて Issue「健全性の見張り」にまとめる。
//   disabled        定期実行のワークフローが止められている（公開リポジトリは60日 push が無いと自動で止まる）
//   never-succeeded 一度も成功していない（Backup が作ったあと一度も通っていなかった）
//   stale-schedule  定期実行なのに、決まった間隔の2倍以上、成功が無い（deploy・backup・watch が支払い上限で12/10から止まっていた）
//   no-jobs         失敗した実行にジョブが1つも無い（支払い上限・workflow file の誤り。ログも出ない）
//   red-persistent  最新の実行が失敗のまま24時間以上
//   stuck-queued    2時間以上、待ち行列のまま（自前ランナーが落ちている・支払い上限）
//   dup-key         ワークフローの YAML に同じキーの重なり（design-doc.yml の with: 重複。ジョブが作られず黙って赤になる）
//   sibling         scripts/sibling-patterns.json に書いた「前に直した形」が、ほかのリポジトリに残っている（横展開漏れ）
// 考え方（出典。2026-12-15 に確かめた）:
//   - 症状を見張る（原因を数えない）：Google SRE Book「Monitoring Distributed Systems」 https://sre.google/sre-book/monitoring-distributed-systems/
//   - 定期の作業は「動かなかった」ことを見張る（デッドマンスイッチ／ハートビート）。この見張り自身も、PC 側が動いた印（health-ping）を
//     Actions 側が毎日見て、止まっていたら知らせる（見張りを見張る）。
//   - 支払い上限の失敗は、ジョブが始まらず注記だけが付く（GitHub Docs「Billing and usage」・community discussions）。ジョブ数0を見分けに使う。
//   - 失敗が積もる前に（DORA の「変更の失敗率・回復までの時間」）見つけて直すため、1日4回（PC）と毎日（Actions）で見る。
// 使い方:
//   node scripts/health-watch.mjs --self-test
//   node scripts/health-watch.mjs [--kinds private,app,game] [--repos a,b] [--light|--full] [--gh] [--issue owner/repo] [--title "…"] [--json]
//   node scripts/health-watch.mjs --check-fresh <workflow.yml> [--issue owner/repo]   # そのワークフローの最後の成功が36時間以内か（見張りの見張り）
//   node scripts/health-watch.mjs --check-job <workflow.yml>:<job> [--issue owner/repo]   # その「ジョブ」が最後に成功（skipped でない）したのが36時間以内か（毎晩の配布 template-sync.yml:sync など。ワークフロー全体は3時間ごとの merge で成功し続けるので stale-schedule に出ない）
//   node scripts/health-watch.mjs --ping    # PC の見張りが動いた印として health-ping.yml を起こす（gh のログインが要る）
//   鍵: GH_TOKEN か GITHUB_TOKEN。無ければ `gh auth token`。非公開リポジトリを読むには、Actions の読み取り権限（Actions: Read）のある鍵が要る。
//   読めなかったリポジトリは「確かめられなかった」に入れる（黙って「問題なし」にしない）。
//   PC の留守（scripts/pc-away.json）: 期限（until）まで、PC の印が無いことと「待ち行列のまま」を Issue にしない（見張り自体は動き、期限で自動で元に戻る）。
// 手順書は routines/health-watch.md。
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeApi, pool, OverBudget } from './gh-api.mjs';
import { readRepos } from './repos.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOUR = 3600e3;
export const TITLE = '健全性の見張り';
export const PING_WORKFLOW = 'health-ping.yml'; // PC の見張りが動くたびに起こす、何もしない印のワークフロー
export const WATCH_WORKFLOW = 'health-watch.yml'; // Actions の見張り。PC の見張りがこれを見る
export const PING_MAX_HOURS = 36;
const SEV = { high: 0, medium: 1, low: 2 };

// ---- cron：5週間ぶんを1分ずつ進めて、いちばん長い空き（ミリ秒）を出す（* ・数・範囲・/ ・ , だけ。曜日と日の両方があれば「どちらか」）
function fieldSet(spec, min, max) {
  const out = new Set();
  for (const part of spec.split(',')) {
    const [range, stepS] = part.split('/');
    const step = stepS ? Number(stepS) : 1;
    let lo = min, hi = max;
    if (range !== '*') {
      const [a, b] = range.split('-');
      lo = Number(a);
      hi = b === undefined ? (stepS ? max : lo) : Number(b);
    }
    if (![lo, hi, step].every(Number.isInteger) || step < 1) return null;
    for (let v = lo; v <= hi; v += step) out.add(v);
  }
  return out;
}
export function cronMaxGapMs(expr, from = Date.UTC(2026, 0, 1)) {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5) return null;
  const sets = [fieldSet(f[0], 0, 59), fieldSet(f[1], 0, 23), fieldSet(f[2], 1, 31), fieldSet(f[3], 1, 12), fieldSet(f[4].replace(/7/g, '0'), 0, 6)];
  if (sets.some((s) => !s || s.size === 0)) return null;
  const domAny = f[2] === '*', dowAny = f[4] === '*';
  let prev = null, max = 0, hits = 0;
  for (let t = from; t < from + 35 * 24 * HOUR; t += 60e3) {
    const d = new Date(t);
    const dayOk = domAny && dowAny ? true : domAny ? sets[4].has(d.getUTCDay()) : dowAny ? sets[2].has(d.getUTCDate()) : sets[2].has(d.getUTCDate()) || sets[4].has(d.getUTCDay());
    if (!(sets[0].has(d.getUTCMinutes()) && sets[1].has(d.getUTCHours()) && sets[3].has(d.getUTCMonth() + 1) && dayOk)) continue;
    if (prev !== null) max = Math.max(max, t - prev);
    prev = t; hits++;
  }
  // 5週間で2回に満たなければ、年1回などの長い間隔。31日として扱う
  return hits < 2 ? 31 * 24 * HOUR : max;
}
export const extractCrons = (yaml) => [...yaml.matchAll(/^\s*-?\s*cron:\s*["']?([^"'#\n]+?)["']?\s*(?:#.*)?$/gm)].map((m) => m[1].trim());

// ---- YAML の同じ階層の同じキーの重なり（ジョブが作られず黙って赤になる）。パーサーは使わず、字下げだけで見る
export function duplicateKeys(yaml) {
  const found = [];
  const scopes = []; // { indent, keys:Set }
  let blockIndent = null;
  yaml.split('\n').forEach((raw, i) => {
    if (!raw.trim() || /^\s*#/.test(raw)) return;
    const indent = raw.match(/^ */)[0].length;
    if (blockIndent !== null) { if (indent > blockIndent) return; blockIndent = null; }
    const m = raw.match(/^( *)(- +)?([A-Za-z0-9_.-]+|"[^"]+"|'[^']+'):(?:\s|$)/);
    if (!m) return;
    const keyIndent = m[1].length + (m[2] ? m[2].length : 0);
    if (m[2]) { while (scopes.length && scopes[scopes.length - 1].indent >= keyIndent) scopes.pop(); scopes.push({ indent: keyIndent, keys: new Set() }); }
    else { while (scopes.length && scopes[scopes.length - 1].indent > keyIndent) scopes.pop(); if (!scopes.length || scopes[scopes.length - 1].indent < keyIndent) scopes.push({ indent: keyIndent, keys: new Set() }); }
    const scope = scopes[scopes.length - 1];
    const key = m[3].replace(/^["']|["']$/g, '');
    if (scope.keys.has(key)) found.push({ key, line: i + 1 });
    scope.keys.add(key);
    if (/:\s*[|>][+-]?\d*\s*(#.*)?$/.test(raw)) blockIndent = keyIndent;
  });
  return found;
}

// ---- 横展開漏れの型（scripts/sibling-patterns.json）
export function loadPatterns(file = join(HERE, 'sibling-patterns.json')) {
  const list = JSON.parse(readFileSync(file, 'utf8'));
  for (const p of list) {
    for (const k of ['id', 'text', 'regex', 'kinds', 'source']) if (!p[k]) throw new Error(`sibling-patterns.json: ${p.id ?? '(id なし)'} に ${k} が無い`);
    new RegExp(p.regex, p.flags || 'm'); // 形がおかしければここで投げる
  }
  return list;
}

// ---- 1つのワークフローの判定（純関数。self-test が全部の場合を回す）
// w: { id, name, path, state, runs:[新しい順 {status, conclusion, created_at, event}], successCount, lastSuccessAt, jobsOfLatestFailure, crons[], text }
export function judgeWorkflow(w, now = Date.now(), opts = {}) {
  const out = [];
  const age = (iso) => (now - Date.parse(iso)) / HOUR;
  const add = (kind, severity, detail) => out.push({ kind, severity, workflow: w.name, path: w.path, detail });
  const scheduled = w.crons?.length > 0;
  // 手で止めたもの（disabled_manually）は、決めて止めたこと（例：研究の定期実行）なので出さない。自動で止まったものだけ
  if (w.state === 'disabled_inactivity' && scheduled) add('disabled', 'high', '60日 push が無く、定期実行が自動で止められた。再開は Actions の画面か `gh workflow enable`');
  if (w.state && w.state !== 'active') return out;
  const queued = (w.runs || []).find((r) => (r.status === 'queued' || r.status === 'waiting') && age(r.created_at) >= 2);
  if (queued) add('stuck-queued', 'high', `${Math.floor(age(queued.created_at))}時間、待ち行列のまま（自前ランナーが落ちている・支払い上限のどちらか）`);
  const done = (w.runs || []).filter((r) => r.status === 'completed');
  const latest = done[0];
  // 「成功」だけでなく、条件で飛ばされた（skipped）・中立（neutral）も、動いている印にする（Auto merge・CI failure issue は何も無い回は飛ばす）
  const aliveRun = done.find((r) => ['success', 'skipped', 'neutral'].includes(r.conclusion));
  const lastAlive = [w.lastSuccessAt, aliveRun?.created_at].filter(Boolean).sort().pop() || null;
  if (latest && ['failure', 'timed_out', 'startup_failure'].includes(latest.conclusion)) {
    if (w.jobsOfLatestFailure === 0) add('no-jobs', 'high', `最新の失敗（${latest.created_at}）にジョブが1つも無い。支払い上限か workflow file の誤り（同じキーの重なりなど）`);
    else if (age(latest.created_at) >= 24 && (!w.lastSuccessAt || Date.parse(w.lastSuccessAt) < Date.parse(latest.created_at))) add('red-persistent', 'medium', `最新の実行が ${latest.conclusion} のまま ${Math.floor(age(latest.created_at))} 時間`);
  }
  if (!opts.light) {
    if (w.successCount === 0 && done.length >= 2 && !aliveRun) add('never-succeeded', 'high', `${done.length}回以上動いて一度も成功していない`);
    if (scheduled) {
      const gaps = w.crons.map(cronMaxGapMs).filter(Boolean);
      const gap = gaps.length ? Math.min(...gaps) : null; // 複数の cron は、いちばん細かいものに合わせる
      if (gap) {
        // 決まった間隔の2倍＋6時間。ただし GitHub は混むと定期の回を遅らせる・落とすので、最低でも24時間は待つ
        const limit = Math.max((2 * gap) / HOUR + 6, 24);
        const last = lastAlive;
        if (last && age(last) > limit) add('stale-schedule', 'high', `最後の成功が ${Math.floor(age(last))} 時間前（決まった間隔の最長 ${Math.round(gap / HOUR)} 時間から決めた ${Math.round(limit)} 時間を超えた）`);
        else if (!last && w.successCount !== 0 && !(w.runs || []).length) add('stale-schedule', 'medium', '定期実行があるのに、一度も動いた記録が無い');
      }
    }
  }
  return out;
}

// ---- ファイルの検査（同じキーの重なり・横展開の型）
export function judgeFile({ repo, kind, path, text }, patterns) {
  const out = [];
  for (const d of duplicateKeys(text)) out.push({ repo, kind: 'dup-key', severity: 'high', path, detail: `${d.line}行目の \`${d.key}:\` が同じ階層で重なっている（ジョブが作られず黙って赤になる）` });
  for (const p of patterns) {
    if (!p.kinds.includes(kind)) continue;
    if (p.pathRegex && !new RegExp(p.pathRegex).test(path)) continue;
    if (new RegExp(p.regex, p.flags || 'm').test(text)) out.push({ repo, kind: 'sibling', severity: p.severity || 'medium', path, detail: `${p.text}（${p.id}・元の記録: ${p.source}）` });
  }
  return out;
}

// ---- 読む
// 軽い読み方（ゲーム250本）: 1リポジトリ1回、最近の実行をまとめて読む。止まった定期・一度も成功なしは見ない（読んでいないので）。
// 見るのは「失敗のまま」「待ち行列のまま」だけ。全部を詳しく読むと GitHub の鍵の回数（1時間5,000回）を使い切る（2026-12-15 の初回で4,500回）
async function scanLight(api, owner, name, kind) {
  const j = await api(`repos/${owner}/${name}/actions/runs?per_page=60`, { nullOn404: true });
  if (!j) throw new Error('404（リポジトリが無い・鍵の権限が足りない）');
  const byWf = new Map();
  for (const r of j.workflow_runs) {
    if (!byWf.has(r.workflow_id)) byWf.set(r.workflow_id, { id: r.workflow_id, name: r.name, path: r.path, state: 'active', runs: [], crons: [], successCount: null, lastSuccessAt: null, jobsOfLatestFailure: null });
    byWf.get(r.workflow_id).runs.push({ status: r.status, conclusion: r.conclusion, created_at: r.created_at, event: r.event, id: r.id });
  }
  const findings = [];
  for (const info of byWf.values()) {
    const latestDone = info.runs.find((r) => r.status === 'completed');
    if (latestDone && ['failure', 'timed_out', 'startup_failure'].includes(latestDone.conclusion)) {
      info.jobsOfLatestFailure = (await api(`repos/${owner}/${name}/actions/runs/${latestDone.id}/jobs?per_page=1`)).total_count;
    }
    findings.push(...judgeWorkflow(info, Date.now(), { light: true }).map((f) => ({ repo: name, ...f })));
  }
  return findings;
}

async function scanRepo(api, owner, { name, kind }, { light, patterns }) {
  if (light) return scanLight(api, owner, name, kind);
  const findings = [];
  const wf = await api(`repos/${owner}/${name}/actions/workflows?per_page=100`, { nullOn404: true });
  if (!wf) throw new Error('404（リポジトリが無い・鍵の権限が足りない）');
  for (const w of wf.workflows) {
    if (w.path.startsWith('dynamic/') || w.path.startsWith('.github/workflows') === false) continue;
    const runsJ = await api(`repos/${owner}/${name}/actions/workflows/${w.id}/runs?per_page=5`);
    const runs = runsJ.workflow_runs.map(({ status, conclusion, created_at, event, id }) => ({ status, conclusion, created_at, event, id }));
    const info = { id: w.id, name: w.name, path: w.path, state: w.state, runs, crons: [], successCount: null, lastSuccessAt: null, jobsOfLatestFailure: null };
    const latestDone = runs.find((r) => r.status === 'completed');
    if (latestDone && ['failure', 'timed_out', 'startup_failure'].includes(latestDone.conclusion)) {
      info.jobsOfLatestFailure = (await api(`repos/${owner}/${name}/actions/runs/${latestDone.id}/jobs?per_page=1`)).total_count;
    }
    const ok = await api(`repos/${owner}/${name}/actions/workflows/${w.id}/runs?status=success&per_page=1`);
    info.successCount = ok.total_count;
    info.lastSuccessAt = ok.workflow_runs[0]?.created_at || null;
    const text = await api(`repos/${owner}/${name}/contents/${w.path}`, { raw: true, nullOn404: true });
    if (text) {
      info.crons = extractCrons(text);
      findings.push(...judgeFile({ repo: name, kind, path: w.path, text }, patterns));
    }
    findings.push(...judgeWorkflow(info, Date.now(), { light: false }).map((f) => ({ repo: name, ...f })));
  }
  return findings;
}

export function render(result, now = new Date()) {
  const { findings, unchecked, scope } = result;
  const sorted = [...findings].sort((a, b) => SEV[a.severity] - SEV[b.severity] || a.repo.localeCompare(b.repo));
  const lines = [
    `最終確認: ${now.toISOString()}（自動。${scope}）`,
    '',
    `見つけたもの **${sorted.length}件**（高 ${sorted.filter((f) => f.severity === 'high').length}・中 ${sorted.filter((f) => f.severity === 'medium').length}）、確かめられなかったリポジトリ ${unchecked.length}`,
    '',
    '手順は `routines/health-watch.md`。直したら同じ種類が二度と起きない仕組み（検査・型の追加）まで入れて `incidents/` に書く。',
    '',
  ];
  if (sorted.length) {
    lines.push('| 重さ | リポジトリ | 種類 | 場所 | 中身 |', '| --- | --- | --- | --- | --- |');
    for (const f of sorted) lines.push(`| ${f.severity === 'high' ? '高' : f.severity === 'medium' ? '中' : '低'} | ${f.repo} | ${f.kind} | ${f.workflow || f.path} | ${f.detail.replace(/\|/g, '／')} |`);
  }
  if (unchecked.length) lines.push('', '確かめられなかった（鍵の権限・時間の予算・API の失敗。「問題なし」ではない）:', ...unchecked.map((u) => `- ${u.repo}: ${u.reason}`));
  return lines.join('\n');
}

export async function run({ owner, repos, light, patterns, api }) {
  const findings = [], unchecked = [];
  await pool(repos, 4, async (r) => {
    try {
      findings.push(...(await scanRepo(api, owner, r, { light: light.has(r.kind), patterns })));
    } catch (e) {
      unchecked.push({ repo: r.name, reason: e instanceof OverBudget ? e.message : String(e.message || e).slice(0, 120) });
    }
  });
  return { findings, unchecked };
}

// ---- Issue（gh）
const gh = (args, token) => execFileSync('gh', args, { encoding: 'utf8', env: { ...process.env, ...(token ? { GH_TOKEN: token } : {}) }, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
async function ghApi(path, opts = {}) {
  try {
    const out = gh(['api', '-H', `Accept: application/vnd.github${opts.raw ? '.raw' : ''}+json`, path]);
    return opts.raw ? out : JSON.parse(out);
  } catch (e) {
    if (opts.nullOn404 && /404/.test(String(e.stderr || e.message))) return null;
    throw new Error(`${String(e.stderr || e.message).trim().slice(0, 100)} ${path}`);
  }
}
function upsertIssue(issueRepo, title, body, wantOpen, closeNote) {
  const open = gh(['issue', 'list', '-R', issueRepo, '--state', 'open', '--search', `"${title}" in:title`, '--json', 'number,title', '--jq', `.[] | select(.title == "${title}") | .number`]).trim().split('\n')[0];
  if (wantOpen) { if (open) gh(['issue', 'edit', open, '-R', issueRepo, '--body', body]); else gh(['issue', 'create', '-R', issueRepo, '--title', title, '--body', body]); }
  else if (open) gh(['issue', 'close', open, '-R', issueRepo, '--comment', closeNote]);
}

// ---- PC の留守（PC を長く切る間）。until（日付）まで、PC が動かないせいで出る知らせだけを止める。見張り自体は止めない
export function loadAway(file = join(HERE, 'pc-away.json')) {
  let cfg;
  try { cfg = JSON.parse(readFileSync(file, 'utf8')); } catch { return null; } // 無ければ留守ではない
  if (!cfg || typeof cfg.until !== 'string' || Number.isNaN(Date.parse(cfg.until))) throw new Error('pc-away.json: until（YYYY-MM-DD）が読めない');
  return cfg;
}
// until の日の終わりまで（日本時間）。過ぎれば自動で留守でなくなる（直し忘れても知らせが戻る）
export function awayActive(cfg, now = Date.now()) {
  return !!cfg && now < Date.parse(`${cfg.until.slice(0, 10)}T23:59:59+09:00`);
}
export function applyAway(result, cfg, now = Date.now()) {
  if (!awayActive(cfg, now)) return result;
  const findings = result.findings.filter((f) => f.kind !== 'stuck-queued');
  const dropped = result.findings.length - findings.length;
  return { ...result, findings, scope: `${result.scope}。PC 留守中（${cfg.until} まで・${cfg.reason || '理由なし'}）のため「待ち行列のまま」${dropped}件は出していない` };
}

// health-ping の実行の名前から、最後の成功より新しい「飛んだ」理由を取り出す（無ければ ''）。runs は新しい順
export const SKIP_PREFIX = 'PC の見張りが飛んだ: ';
export function skipNote(runs, lastSuccessAt) {
  const r = (runs || []).find((x) => typeof x.display_title === 'string' && x.display_title.startsWith(SKIP_PREFIX));
  if (!r || (lastSuccessAt && Date.parse(r.created_at) <= Date.parse(lastSuccessAt))) return '';
  return `最後に PC が飛ばした理由（${r.created_at}）: ${r.display_title.slice(SKIP_PREFIX.length)}\n`;
}

// PC の見張りが動いた印（health-ping の最後の成功）が古ければ true
export function pingStale(lastSuccessAt, now = Date.now()) {
  return !lastSuccessAt || (now - Date.parse(lastSuccessAt)) / HOUR > PING_MAX_HOURS;
}

function selfTest() {
  let n = 0;
  const ok = (c, m) => { if (!c) { console.error('✗ ' + m); process.exit(1); } n++; console.log('✓ ' + m); };
  const now = Date.parse('2026-12-15T12:00:00Z');
  const ago = (h) => new Date(now - h * HOUR).toISOString();
  ok(cronMaxGapMs('0 * * * *') === HOUR, 'cron 毎時 → 1時間');
  ok(cronMaxGapMs('11 0 * * *') === 24 * HOUR, 'cron 毎日 → 24時間');
  ok(cronMaxGapMs('26 1 * * 4') === 7 * 24 * HOUR, 'cron 週1（木曜）→ 7日');
  ok(cronMaxGapMs('29 */6 * * *') === 6 * HOUR, 'cron 6時間おき → 6時間');
  ok(cronMaxGapMs('0 0 1 * *') === 31 * 24 * HOUR, 'cron 月1 → 31日扱い');
  ok(cronMaxGapMs('おかしい') === null, 'cron の形がおかしければ null');
  ok(extractCrons('on:\n  schedule:\n    - cron: "11 0 * * *"  # 毎日\n    - cron: \'0 3 * * 1\'\n').join('|') === '11 0 * * *|0 3 * * 1', 'YAML から cron を取り出す');
  // YAML
  const dup = 'jobs:\n  a:\n    uses: x@main\n    with:\n      mode: warn\n    with:\n      runner: y\n';
  ok(duplicateKeys(dup).length === 1 && duplicateKeys(dup)[0].key === 'with', '同じ階層の with: の重なりを見つける（design-doc.yml の事故）');
  const okYaml = 'jobs:\n  a:\n    steps:\n      - name: x\n        with:\n          k: 1\n      - name: y\n        with:\n          k: 2\n  b:\n    with:\n      k: 3\n';
  ok(duplicateKeys(okYaml).length === 0, '別の階層・別のステップの with: は重なりでない');
  ok(duplicateKeys('a:\n  run: |\n    x:\n    x:\n  b: 1\n').length === 0, '複数行の文字列（run: |）の中は見ない');
  // ワークフローの判定
  const base = { id: 1, name: 'Backup', path: '.github/workflows/backup.yml', state: 'active', runs: [], crons: [], successCount: 5, lastSuccessAt: ago(1), jobsOfLatestFailure: null };
  const kinds = (w, o) => judgeWorkflow(w, now, o).map((f) => f.kind).join(',');
  ok(kinds(base) === '', '健全なら何も出ない');
  ok(kinds({ ...base, state: 'disabled_inactivity', crons: ['0 0 * * *'] }) === 'disabled', '定期実行が自動で止められたら disabled');
  ok(kinds({ ...base, state: 'disabled_manually', crons: ['0 0 * * *'] }) === '', '手で止めたもの（決めて止めたこと）は出さない');
  ok(kinds({ ...base, successCount: 0, lastSuccessAt: null, crons: ['11 0 * * *'], runs: [{ status: 'completed', conclusion: 'skipped', created_at: ago(2) }, { status: 'completed', conclusion: 'skipped', created_at: ago(3) }] }) === '', '条件で飛ばされた（skipped）回だけでも、動いている印にする（Auto merge・CI failure issue）');
  ok(kinds({ ...base, successCount: 0, lastSuccessAt: null, runs: [{ status: 'completed', conclusion: 'failure', created_at: ago(1) }, { status: 'completed', conclusion: 'failure', created_at: ago(30) }], jobsOfLatestFailure: 3 }) === 'never-succeeded', '一度も成功していない（Backup の事故）');
  ok(kinds({ ...base, crons: ['11 0 * * *'], lastSuccessAt: ago(100) }) === 'stale-schedule', '毎日の定期が100時間成功していない（deploy・backup・watch の事故）');
  ok(kinds({ ...base, crons: ['11 0 * * *'], lastSuccessAt: ago(40) }) === '', '毎日の定期が40時間前なら許す（2倍＋6時間＝54時間まで）');
  ok(kinds({ ...base, crons: ['29 */6 * * *'], lastSuccessAt: ago(20) }) === '' && kinds({ ...base, crons: ['29 */6 * * *'], lastSuccessAt: ago(26) }) === 'stale-schedule', '6時間おきの定期は最低24時間まで待つ（GitHub の遅れ）');
  ok(kinds({ ...base, crons: ['26 1 * * 4'], lastSuccessAt: ago(24 * 10) }) === '', '週1の定期が10日前なら許す（14日まで）');
  ok(kinds({ ...base, crons: ['26 1 * * 4'], lastSuccessAt: ago(24 * 20) }) === 'stale-schedule', '週1の定期が20日前なら知らせる');
  ok(kinds({ ...base, runs: [{ status: 'completed', conclusion: 'failure', created_at: ago(2) }], jobsOfLatestFailure: 0 }) === 'no-jobs', '失敗の実行にジョブが無い（支払い上限・YAML の誤り）');
  ok(kinds({ ...base, runs: [{ status: 'completed', conclusion: 'failure', created_at: ago(30) }], lastSuccessAt: ago(50), jobsOfLatestFailure: 2 }) === 'red-persistent', '失敗のまま30時間');
  ok(kinds({ ...base, runs: [{ status: 'completed', conclusion: 'failure', created_at: ago(30) }], lastSuccessAt: ago(1), jobsOfLatestFailure: 2 }) === '', '失敗のあとに成功が出ていれば出さない');
  ok(kinds({ ...base, runs: [{ status: 'queued', conclusion: null, created_at: ago(3) }] }) === 'stuck-queued', '3時間待ち行列のまま（ランナーが落ちている）');
  ok(kinds({ ...base, runs: [{ status: 'queued', conclusion: null, created_at: ago(0.5) }] }) === '', '30分の待ちは普通');
  ok(kinds({ ...base, crons: ['11 0 * * *'], lastSuccessAt: ago(900), successCount: 3 }, { light: true }) === '', '軽い読み方では「最後の成功」を見ない（読んでいないので）');
  // 横展開の型
  const pats = [{ id: 'literal-ubuntu', text: '非公開リポジトリの Deploy/Backup/Watch が ubuntu-latest 固定', regex: 'runs-on:\\s*ubuntu-latest\\s*$', kinds: ['private'], pathRegex: '(deploy|backup|watch)', source: 'incidents/x.md' }];
  ok(judgeFile({ repo: 'r', kind: 'private', path: '.github/workflows/backup.yml', text: 'jobs:\n  b:\n    runs-on: ubuntu-latest\n' }, pats).map((f) => f.kind).join() === 'sibling', '型に合うファイルを見つける');
  ok(judgeFile({ repo: 'r', kind: 'game', path: '.github/workflows/backup.yml', text: 'runs-on: ubuntu-latest\n' }, pats).length === 0, '対象外の種類は見ない');
  ok(judgeFile({ repo: 'r', kind: 'private', path: '.github/workflows/check.yml', text: 'runs-on: ubuntu-latest\n' }, pats).length === 0, 'pathRegex に合わない名前は見ない');
  ok(loadPatterns().length >= 1, 'sibling-patterns.json が読める');
  // 見張りの見張り
  const sk = [{ display_title: 'PC の見張りが飛んだ: node が無い', created_at: ago(5) }];
  ok(skipNote(sk, ago(1)) === '' && skipNote(sk, ago(10)).includes('node') && skipNote([{ display_title: 'PC の見張りが動いた', created_at: ago(1) }], null) === '', '飛んだ理由は、最後の成功より新しいときだけ、飛んだ実行の名前から出す');
  ok(skipNote(sk, ago(40)).includes('node が無い') && skipNote(sk, null).includes('node が無い'), '飛んだ理由が Issue の本文に入る');
  const cfi = (on) => `name: CI failure issue\non:\n  workflow_run:\n    types: [completed]\n${on}jobs:\n  report:\n    uses: satou-aaaaa/shared-workflows/.github/workflows/ci-failure-issue.yml@main\n`;
  const noPatrol = (t) => judgeFile({ repo: 'x', kind: 'private', path: '.github/workflows/ci-failure-issue.yml', text: t }, loadPatterns()).some((f) => f.detail.includes('ci-failure-issue-no-patrol'));
  ok(noPatrol(cfi('')) && noPatrol(cfi('  schedule:\n    - cron: "1 * * * *"\n')) && noPatrol(cfi('  workflow_dispatch:\n')) && !noPatrol(cfi('  schedule:\n    - cron: "1 * * * *"\n  workflow_dispatch:\n')), 'ci-failure-issue の呼び出しに schedule と workflow_dispatch の片方でも無ければ知らせる（Issue が閉じない）');
  ok(pingStale(null, now) && pingStale(ago(40), now) && !pingStale(ago(10), now), 'PC の見張りの印が36時間より古い・無ければ止まっていると見る');
  // PC の留守
  const away = { until: '2027-01-08', reason: 'PC を切る' };
  const jan7 = Date.parse('2027-01-07T12:00:00+09:00'), jan9 = Date.parse('2027-01-09T00:30:00+09:00');
  ok(awayActive(away, jan7) && !awayActive(away, jan9) && !awayActive(null, jan7), '留守は期限の日の終わりまで。過ぎれば自動で戻る・設定が無ければ留守でない');
  const sample = { findings: [{ repo: 'a', kind: 'stuck-queued', severity: 'high', detail: 'x' }, { repo: 'b', kind: 'never-succeeded', severity: 'high', detail: 'y' }], unchecked: [], scope: 't' };
  ok(applyAway(sample, away, jan7).findings.map((f) => f.kind).join() === 'never-succeeded' && applyAway(sample, away, jan7).scope.includes('1件は出していない'), '留守の間は「待ち行列のまま」だけ除き、本当の故障は残す（理由を本文に書く）');
  ok(applyAway(sample, away, jan9).findings.length === 2, '期限を過ぎたら待ち行列も出る');
  let bad = false; try { loadAway(join(HERE, 'sibling-patterns.json')); } catch { bad = true; }
  ok(bad, 'until が読めない設定は黙って無視せずエラーにする');
  ok(loadAway(join(HERE, 'no-such-away.json')) === null, '設定ファイルが無ければ留守でない');
  // 文章
  const text = render({ findings: [{ repo: 'a', kind: 'disabled', severity: 'high', workflow: 'W', detail: 'x|y' }], unchecked: [{ repo: 'b', reason: '404' }], scope: 't' }, new Date(now));
  ok(text.includes('見つけたもの **1件**') && text.includes('x／y') && text.includes('- b: 404'), '本文に件数・表・確かめられなかったものが出る');
  console.log(`${n} 件通った`);
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  if (args.includes('--self-test')) return selfTest();
  const owner = opt('--owner', process.env.OWNER || 'satou-aaaaa');
  // 読む鍵（非公開リポジトリの Actions を読める鍵）と Issue を書く鍵は分けてよい。無ければ GH_TOKEN を両方に使う
  let token = process.env.HEALTH_READ_TOKEN || process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  if (!token) { try { token = gh(['auth', 'token']).trim(); } catch { /* 鍵なしで読める範囲だけ読む */ } }
  // --gh: 読み取りを `gh api` 経由にする（gh のログインだけで読めるとき。fetch で直接読めない環境の逃げ道）
  const api = args.includes('--gh') ? ghApi : makeApi(token);
  const issueRepo = opt('--issue', '');

  if (args.includes('--ping')) {
    const note = opt('--note', ''); // 飛ばした理由。あると成功の印にならず、理由だけが Issue に出る
    gh(['workflow', 'run', PING_WORKFLOW, '-R', opt('--ping-repo', 'satou-aaaaa/shared-workflows'), ...(note ? ['-f', `note=${note}`] : [])]);
    console.log(note ? `飛ばした理由を送った（health-ping）: ${note}` : '動いた印を送った（health-ping）');
    return;
  }
  if (args.includes('--check-job')) {
    // ワークフロー全体でなく1つのジョブの最後の成功を見る（skipped は成功に数えない）。2026-12-23 template-sync の sync は
    // 毎晩の cron の回だけ動き、3時間ごとの回では skipped になる。ワークフローとしては成功し続けるので、sync が飛んでも stale-schedule に出なかった
    const [wf, job] = opt('--check-job').split(':');
    const home = opt('--repo', 'satou-aaaaa/shared-workflows');
    const j = await api(`repos/${home}/actions/workflows/${wf}/runs?status=success&per_page=30`);
    let last = null;
    for (const r of (j.workflow_runs || []).slice(0, 12)) {
      const jobs = await api(`repos/${home}/actions/runs/${r.id}/jobs?per_page=30`);
      if ((jobs.jobs || []).some((x) => x.name === job && x.conclusion === 'success')) { last = r.created_at; break; }
    }
    const stale = pingStale(last);
    const body = `${wf} のジョブ ${job} の最後の成功: ${last || '直近の記録に無い'}。${PING_MAX_HOURS}時間より古いので、毎晩の配布が飛んでいる（静かな故障。定期実行の遅れ・if の条件・鍵のどれか）。\nやること: 原因（実行のきっかけの cron と、そのジョブの if 条件）を見て直す。急ぐときは ${wf} を workflow_dispatch で起こす。routines/health-watch.md「見張りが止まったとき」。`;
    console.log(stale ? body : `${wf} の ${job} は動いている（最後の成功 ${last}）`);
    if (issueRepo) upsertIssue(issueRepo, `${TITLE}（${wf} の ${job}）が止まっている`, body, stale, `${wf} の ${job} が動いたので閉じます（最後の成功 ${last}）`);
    if (stale) process.exitCode = 3;
    return;
  }
  if (args.includes('--check-fresh')) {
    const wf = opt('--check-fresh');
    const home = opt('--repo', 'satou-aaaaa/shared-workflows');
    const j = await api(`repos/${home}/actions/workflows/${wf}/runs?status=success&per_page=1`);
    const last = j.workflow_runs[0]?.created_at || null;
    const away = wf === PING_WORKFLOW ? loadAway() : null; // 留守の間は PC の印が無いのは故障でない（期限で自動で戻る）
    const stale = pingStale(last) && !awayActive(away);
    const who = wf === PING_WORKFLOW ? 'PC の見張り' : 'Actions の見張り';
    let why = '';
    if (wf === PING_WORKFLOW && stale) { // 飛ばした理由が送られていれば Issue に書く（ログが PC の中にしか無いと気づけない）
      try { why = skipNote((await api(`repos/${home}/actions/workflows/${wf}/runs?per_page=10`)).workflow_runs, last); } catch { /* 理由が読めなくても本体は出す */ }
    }
    const body = `${why}${who}が動いた印（${wf}）の最後の成功: ${last || '一度も無い'}。${PING_MAX_HOURS}時間より古いので、${who}が止まっている（静かな故障）。\nやること: routines/health-watch.md「見張りが止まったとき」。`;
    console.log(stale ? body : awayActive(away) && pingStale(last) ? `${who}は留守（${away.until} まで・${away.reason || ''}）。最後の印 ${last || '一度も無い'}。期限を過ぎたら自動で見張りに戻る` : `${who}は動いている（最後の印 ${last}）`);
    if (issueRepo) upsertIssue(issueRepo, `${TITLE}（${who}）が止まっている`, body, stale, awayActive(away) && pingStale(last) ? `${who}は留守（${away.until} まで）なので閉じます。期限を過ぎて印が無ければ、また開きます（自動）` : `${who}が動いた（${last}）ので閉じます（自動）`);
    if (stale) process.exitCode = 3; // 止まっている（PC の呼び出しが、代わりに動くための印。Actions の回は 3 を失敗にしない）
    return;
  }

  const kinds = opt('--kinds', 'private,app,game').split(',');
  const only = opt('--repos', '') ? new Set(opt('--repos').split(',')) : null;
  // repos.txt はゲーム・アプリの一覧で、ここ自身と控え（ops-backup）は載っていない。見張りの対象には必ず入れる
  const all = readRepos();
  for (const extra of [{ name: 'shared-workflows', kind: 'app' }, { name: 'ops-backup', kind: 'private' }]) if (!all.some((r) => r.name === extra.name)) all.push(extra);
  // 先に非公開・アプリ（大事なもの）。予算が尽きても、読めなかったのは後ろのゲームだけになる
  const order = { private: 0, app: 1, game: 2 };
  const repos = all.filter((r) => kinds.includes(r.kind) && (!only || only.has(r.name))).sort((a, b) => (order[a.kind] ?? 3) - (order[b.kind] ?? 3));
  // 軽い読み方: 既定でゲームだけ（250本あり、1本ずつ全部読むと GitHub の回数を使い切る）。--light で全部、--full で全部を詳しく
  const light = new Set(args.includes('--light') ? ['private', 'app', 'game'] : args.includes('--full') ? [] : ['game']);
  const r = await run({ owner, repos, light, patterns: loadPatterns(), api });
  const result = applyAway({ ...r, scope: `${repos.length}リポジトリ（${kinds.join('・')}）` }, loadAway());
  if (args.includes('--json')) console.log(JSON.stringify(result, null, 1));
  const text = render(result);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) execFileSync('sh', ['-c', 'cat >> "$GITHUB_STEP_SUMMARY"'], { input: text + '\n' });
  if (issueRepo) upsertIssue(issueRepo, opt('--title', TITLE), text, result.findings.length > 0, `最後の見張りで見つけたものが無くなったので閉じます（自動。${new Date().toISOString()}）`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e.message || e); process.exit(1); });
