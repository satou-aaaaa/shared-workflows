// CI の実行時間を集計して Markdown を標準出力に書く（Claude は使わない）。
// 使い方: GH_TOKEN=... OWNER=satou-aaaaa REPOS="a b c" node scripts/ci-time.mjs
// 直近7日とその前の7日を比べ、ワークフローごとの回数・中央値・p90・合計分を出す。
// 合計時間が長い上位のワークフローは、中央値以上かかった最新の成功した実行の「遅いステップ」も出す。
// 時間は実行の開始から終了まで（実行機の空き待ちも入る）。
// 「待ちと中身」の節は、回数の多いワークフローの最近の実行のジョブを読み、空き待ち（作られてから始まるまで）と中身を分けて出す。
// 中央値が伸びても、待ちか中身かが分からず、配布の夜に枠が朝まで埋まったのを次の週まで見落とした（incidents/2026-12-01-ci-queue-template-sync.md）

import { makeApi, pool, reportUsage, OverBudget, checkBudget } from "./gh-api.mjs";

const owner = process.env.OWNER || "satou-aaaaa";
const repos = (process.env.REPOS || "").split(/\s+/).filter(Boolean);
const DAY = 86400e3;
const now = Date.now();

// 読み方は gh-api.mjs にそろえる（1回の時間の上限・4本ずつ並べる・予算。gh を1回ずつ起こすと遅く、88本で時間切れが近かった。
// incidents/2026-11-09-weekly-jobs-timeout.md）
const api = makeApi();

// 直近14日の完了した実行を集める（最大1000件／リポジトリ）
async function runs(repo) {
  const since = new Date(now - 14 * DAY).toISOString().slice(0, 10);
  const out = [];
  for (let page = 1; page <= 10; page++) {
    // 実行の一覧は予算の 7 割までで読むのをやめ、残りを下の「遅いステップ」「待ちと中身」に残す。
    // 2026-12-03 は一覧だけで予算を使い切り、78本が読めず、2つの節も全部「読めませんでした」になった（incidents/2026-12-03-ci-time-report-budget.md）
    checkBudget(0.3);
    // exclude_pull_requests: 各実行に付く PR の一覧を省いて応答を軽くする（使っていない）
    const j = await api(`repos/${owner}/${repo}/actions/runs?status=completed&created=>=${since}&exclude_pull_requests=true&per_page=100&page=${page}`);
    out.push(...j.workflow_runs);
    if (j.workflow_runs.length < 100) break;
  }
  return out
    .filter((r) => r.run_started_at && r.updated_at)
    .map((r) => ({
      id: r.id,
      name: r.name,
      path: r.path,
      event: r.event,
      conclusion: r.conclusion,
      start: Date.parse(r.run_started_at),
      sec: Math.max(0, (Date.parse(r.updated_at) - Date.parse(r.run_started_at)) / 1000),
    }));
}

const q = (xs, p) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const fmt = (sec) => (sec >= 60 ? `${Math.floor(sec / 60)}分${String(Math.round(sec % 60)).padStart(2, "0")}秒` : `${Math.round(sec)}秒`);
const min = (sec) => (sec / 60).toFixed(1);

function stats(list) {
  const secs = list.filter((r) => r.conclusion !== "skipped" && r.conclusion !== "cancelled").map((r) => r.sec);
  return { n: secs.length, p50: q(secs, 0.5), p90: q(secs, 0.9), total: secs.reduce((a, b) => a + b, 0) };
}

// 8本ずつ並べる。4本では1回の応答待ち（約2秒）で1秒に2回しか読めず、259本で予算を使い切った（2026-12-03）。
// 1秒12回までの間隔は gh-api.mjs が守るので、二次の制限（同時100・1分900点）は超えない
const perRepo = await pool(repos, 8, async (repo) => {
  const rows = [];
  let all;
  try {
    all = await runs(repo);
  } catch (e) {
    return [{ repo, error: e instanceof OverBudget ? `${e.message}ので読まず` : String(e.message) }];
  }
  const byWf = new Map();
  for (const r of all) {
    if (!byWf.has(r.path)) byWf.set(r.path, []);
    byWf.get(r.path).push(r);
  }
  for (const [path, list] of byWf) {
    const cur = list.filter((r) => r.start >= now - 7 * DAY);
    const prev = list.filter((r) => r.start < now - 7 * DAY);
    const events = [...new Set(cur.map((r) => r.event))].join(",");
    // 遅いステップを見る実行は「中央値以上かかった最新の成功」。ただの最新だと、変更が無くて重い検査を飛ばした
    // 速い実行を拾い、checkout の2秒しか出ないことがある（2026-11-05 last-tell QA）
    const st = stats(cur);
    const oks = cur.filter((r) => r.conclusion === "success").sort((a, b) => b.start - a.start);
    const lastOk = oks.find((r) => r.sec >= st.p50) || oks[0];
    const recent = cur.filter((r) => r.conclusion === "success" || r.conclusion === "failure").sort((a, b) => b.start - a.start).slice(0, 3).map((r) => r.id);
    rows.push({ repo, name: list[0].name, path, events, cur: st, prev: stats(prev), lastOk, recent });
  }
  return rows;
});
const rows = perRepo.flat();

const ok = rows.filter((r) => !r.error && r.cur.n > 0).sort((a, b) => b.cur.total - a.cur.total);
const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
const sumCur = ok.reduce((a, r) => a + r.cur.total, 0);
const sumPrev = rows.filter((r) => !r.error).reduce((a, r) => a + r.prev.total, 0);

const lines = [];
lines.push(`${day} 時点（自動）。直近7日の CI の実行時間です。合計 **${min(sumCur)} 分**（前の7日 ${min(sumPrev)} 分）。`);
lines.push("時間は実行の開始から終了まで（空き待ちも入る。待ちと中身を分けたものは下の節）。取り消し・スキップは除く。改善の手順は routines/ci-speedup.md。");
lines.push("");
// 合計時間の上位5本: 最新の成功した実行の遅いステップ
lines.push("### 遅いステップ（合計時間の上位5本、中央値以上かかった最新の成功した実行）", "");
for (const r of ok.slice(0, 5)) {
  if (!r.lastOk) continue;
  try {
    const j = await api(`repos/${owner}/${r.repo}/actions/runs/${r.lastOk.id}/jobs?per_page=50`);
    const steps = [];
    for (const job of j.jobs) {
      for (const s of job.steps || []) {
        if (!s.started_at || !s.completed_at) continue;
        steps.push({ job: job.name, step: s.name, sec: (Date.parse(s.completed_at) - Date.parse(s.started_at)) / 1000 });
      }
    }
    steps.sort((a, b) => b.sec - a.sec);
    const top = steps.slice(0, 3).map((s) => `${s.job} › ${s.step} ${fmt(s.sec)}`).join(" / ");
    lines.push(`- **${r.repo} ${r.name}**（[実行](https://github.com/${owner}/${r.repo}/actions/runs/${r.lastOk.id})）: ${top || "ステップ情報なし"}`);
  } catch (e) {
    lines.push(`- **${r.repo} ${r.name}**: 読めませんでした（${e.message}）`);
  }
}
// 待ちと中身：回数の多いワークフロー（名前ごと、全リポジトリ合わせて）の上位8つについて、最近の実行を最大12件読む
lines.push("", "### 待ちと中身（回数の多いワークフロー、最近の実行のジョブ）", "");
const byName = new Map();
for (const r of ok) {
  if (!byName.has(r.name)) byName.set(r.name, { n: 0, ids: [] });
  const b = byName.get(r.name);
  b.n += r.cur.n;
  b.ids.push(...r.recent.map((id) => ({ repo: r.repo, id })));
}
const WAIT_ALERT = 15 * 60;
const waitRows = [];
for (const [name, b] of [...byName].sort((a, c) => c[1].n - a[1].n).slice(0, 8)) {
  const waits = [], runsSec = [];
  try {
    const got = await pool(b.ids.slice(0, 12), 4, (x) => api(`repos/${owner}/${x.repo}/actions/runs/${x.id}/jobs?per_page=50`));
    for (const j of got) for (const job of j.jobs || []) {
      if (!job.created_at || !job.started_at || !job.completed_at || job.conclusion === "skipped") continue;
      waits.push(Math.max(0, (Date.parse(job.started_at) - Date.parse(job.created_at)) / 1000));
      runsSec.push(Math.max(0, (Date.parse(job.completed_at) - Date.parse(job.started_at)) / 1000));
    }
  } catch (e) {
    waitRows.push(`| ${name} | ${b.n} | 読めませんでした（${e instanceof OverBudget ? "予算" : e.message}） | | |`);
    continue;
  }
  if (!waits.length) continue;
  const w = q(waits, 0.5);
  waitRows.push(`| ${name} | ${b.n} | ${fmt(w)}${w >= WAIT_ALERT ? " ⚠" : ""} | ${fmt(q(waits, 0.9))} | ${fmt(q(runsSec, 0.5))} |`);
}
if (waitRows.length) {
  lines.push("| ワークフロー | 回数(7日) | 待ちの中央値 | 待ちの p90 | 中身の中央値 |", "| --- | ---: | ---: | ---: | ---: |", ...waitRows);
  if (waitRows.some((l) => l.includes("⚠"))) lines.push("", "⚠ 待ちの中央値が15分以上：同時実行の枠（無料は20ジョブ）が詰まっている。一斉配布の時間・PR ごとのジョブ数を見る（routines/ci-speedup.md 手順3）");
}

const bad = rows.filter((r) => r.error);
if (bad.length) lines.push("", "### 読めなかったリポジトリ", "", ...bad.map((r) => `- ${r.repo}: ${r.error}`));
const u = reportUsage("CI時間");
if (u.warn) lines.push("", `⏱ ${u.text}。時間切れが近い（予算の ${u.rate}%）`);

// 表は最後に置く（長すぎて fit-body.mjs が後ろを切るとき、合計の短い行から落ちるように。incidents/2026-11-12-ci-time-report-body-too-long.md）
lines.push("", "### ワークフローごと（合計時間の長い順）", "");
lines.push("| リポジトリ | ワークフロー | きっかけ | 回数 | 中央値 | p90 | 合計(分) | 前週の中央値 |");
lines.push("| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |");
for (const r of ok) {
  const file = r.path.replace(/^\.github\/workflows\//, "").replace(/@.*$/, "");
  lines.push(
    `| ${r.repo} | ${r.name}（${file}） | ${r.events} | ${r.cur.n} | ${fmt(r.cur.p50)} | ${fmt(r.cur.p90)} | ${min(r.cur.total)} | ${r.prev.n ? fmt(r.prev.p50) : "—"} |`,
  );
}
process.stdout.write(lines.join("\n") + "\n");
