#!/usr/bin/env node
// 非公開リポジトリの GitHub Actions の今月の使用量を数え、無料枠（GitHub Free は月 $12 分＝Linux で約2,000分）に対する割合を出す。
// 60% を超えた、または（5日目から）月末までに使い切る勢いなら Issue「Actions の無料枠」を立てる（本文を替える）。下がれば閉じる。Claude は使わない。
//
// 出典（2026-12-09 に確かめた）：
// - 無料枠は金額で $12/月（GitHub Free）。公開リポジトリの標準ランナーは無料で枠を減らさない。支払い方法が無ければ使い切ると止まる。
//   https://docs.github.com/en/billing/concepts/product-billing/github-actions
// - 使用量の API（fine-grained token の Account 権限「Plan: Read」）：GET /users/{username}/settings/billing/usage
//   https://docs.github.com/en/rest/billing/usage
//
// 使い方：
//   USAGE_TOKEN=... node scripts/actions-usage.mjs [--owner satou-aaaaa] [--issue owner/repo]   # Actions「Actions usage」
//   node scripts/actions-usage.mjs --runs <repo...>    # 鍵なしで（gh の読める範囲で）今月の workflow ごとの分数を数える（手で内訳を出すとき）
//   node scripts/actions-usage.mjs --self-test
// 決まりと手の打ち方は routines/ci-budget.md。
import { execFileSync } from "node:child_process";

export const INCLUDED_USD = Number(process.env.INCLUDED_USD || 12);
export const WARN_RATIO = Number(process.env.WARN_RATIO || 0.6);
const TITLE = "Actions の無料枠";

// 使用量の明細（usageItems）から、Actions の分（Minutes）を非公開リポジトリごとに足す
export function summarize(items, isPublic, now = new Date()) {
  const byRepo = new Map();
  let usd = 0, minutes = 0;
  for (const it of items || []) {
    if (String(it.product || "").toLowerCase() !== "actions") continue;
    if (!/minute/i.test(String(it.unitType || ""))) continue; // 保存（GB）は別の枠
    const repo = String(it.repositoryName || "(不明)").split("/").pop();
    if (isPublic(repo)) continue; // 公開リポジトリは無料で枠を減らさない
    const r = byRepo.get(repo) || { usd: 0, minutes: 0 };
    r.usd += Number(it.grossAmount || 0);
    r.minutes += Number(it.quantity || 0);
    byRepo.set(repo, r);
    usd += Number(it.grossAmount || 0);
    minutes += Number(it.quantity || 0);
  }
  const day = now.getUTCDate();
  const days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const ratio = usd / INCLUDED_USD;
  const projected = day > 0 ? ratio * days / day : ratio;
  const repos = [...byRepo.entries()].sort((a, b) => b[1].usd - a[1].usd);
  return { usd, minutes, ratio, projected, day, days, repos, warn: ratio >= WARN_RATIO || (day >= 5 && projected >= 1) };
}

export function body(s, month) {
  const pct = (x) => `${Math.round(x * 100)}%`;
  const lines = [
    `${month}（${s.day}日まで、自動）。非公開リポジトリの Actions は無料枠の **${pct(s.ratio)}**（$${s.usd.toFixed(2)} / $${INCLUDED_USD}・約${Math.round(s.minutes)}分）。このままだと月末に **${pct(s.projected)}**。`,
    "",
    "使い切ると、支払い方法が無いので非公開リポジトリの Actions（Check・Deploy など）が月末まで止まります。",
    "やること：`routines/ci-budget.md` の「手の打ち方」を上から。お金のかかる案（支払い方法の登録・予算の引き上げ）は satou さんにカードで聞く。",
    "",
    "| リポジトリ | 分 | 金額 |",
    "| --- | ---: | ---: |",
    ...s.repos.map(([r, v]) => `| ${r} | ${Math.round(v.minutes)} | $${v.usd.toFixed(2)} |`),
  ];
  return lines.join("\n");
}

function gh(args, token) {
  const env = { ...process.env };
  if (token) env.GH_TOKEN = token;
  // 失敗の文（非公開リポジトリの 404 など）はログに出さず、呼んだ側で扱う
  return execFileSync("gh", args, { encoding: "utf8", env, maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "pipe"] });
}

function selfTest() {
  const items = [
    { product: "actions", sku: "actions_linux", unitType: "Minutes", quantity: 1000, grossAmount: 6, repositoryName: "satou-aaaaa/priv" },
    { product: "actions", sku: "actions_linux", unitType: "Minutes", quantity: 5000, grossAmount: 30, repositoryName: "satou-aaaaa/pub" },
    { product: "actions", sku: "actions_storage", unitType: "GigabyteHours", quantity: 9, grossAmount: 1, repositoryName: "satou-aaaaa/priv" },
    { product: "git_lfs", unitType: "Minutes", quantity: 9, grossAmount: 9, repositoryName: "satou-aaaaa/priv" },
  ];
  const s = summarize(items, (r) => r === "pub", new Date(Date.UTC(2026, 11, 10)));
  const ok = (c, m) => { if (!c) { console.error("✗ " + m); process.exit(1); } console.log("✓ " + m); };
  ok(s.minutes === 1000 && s.usd === 6, "公開リポジトリ・保存・ほかの品目を数えない");
  ok(Math.abs(s.ratio - 0.5) < 1e-9, "割合は $12 に対して");
  ok(Math.abs(s.projected - 0.5 * 31 / 10) < 1e-9 && s.warn, "月の途中なら月末の見込みで知らせる（50% でも 10日目なら 155%）");
  const t = summarize([{ product: "actions", unitType: "Minutes", quantity: 100, grossAmount: 0.6, repositoryName: "x" }], () => false, new Date(Date.UTC(2026, 11, 28)));
  ok(!t.warn, "少なければ知らせない");
  ok(body(s, "2026-12").includes("| priv | 1000 | $6.00 |"), "本文にリポジトリごとの表");
}

function byWorkflow(repos, owner) {
  const now = new Date();
  const since = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const rows = [];
  for (const repo of repos) {
    const runs = JSON.parse(gh(["api", "--paginate", "--slurp", `repos/${owner}/${repo}/actions/runs?per_page=100&created=>=${since}`])).flatMap((p) => p.workflow_runs);
    const agg = new Map();
    for (const run of runs) {
      const jobs = JSON.parse(gh(["api", `repos/${owner}/${repo}/actions/runs/${run.id}/jobs?per_page=100&filter=all`])).jobs || [];
      // 課金はジョブごとに1分単位へ切り上げ
      const min = jobs.reduce((a, j) => a + (j.started_at && j.completed_at ? Math.ceil(Math.max(0, Date.parse(j.completed_at) - Date.parse(j.started_at)) / 60000) : 0), 0);
      const a = agg.get(run.name) || { min: 0, runs: 0, events: {} };
      a.min += min; a.runs += 1; a.events[run.event] = (a.events[run.event] || 0) + 1;
      agg.set(run.name, a);
    }
    for (const [name, a] of agg) rows.push([a.min, a.runs, repo, name, JSON.stringify(a.events)]);
  }
  rows.sort((a, b) => b[0] - a[0]);
  console.log("| 分 | 回 | リポジトリ | workflow | きっかけ |\n| ---: | ---: | --- | --- | --- |");
  for (const r of rows) console.log(`| ${r.join(" | ")} |`);
  console.log(`\n合計 ${rows.reduce((a, r) => a + r[0], 0)} 分（${since} から）`);
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const owner = opt("--owner", process.env.OWNER || "satou-aaaaa");
  if (args.includes("--self-test")) return selfTest();
  if (args.includes("--runs")) return byWorkflow(args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--owner"), owner);

  const token = process.env.USAGE_TOKEN;
  const summary = process.env.GITHUB_STEP_SUMMARY;
  const say = (t) => { console.log(t); if (summary) execFileSync("sh", ["-c", 'cat >> "$GITHUB_STEP_SUMMARY"'], { input: t + "\n" }); };
  if (!token) {
    console.log("::warning::鍵 USAGE_TOKEN（fine-grained token・Account の Plan: Read）がまだ無いので数えない（routines/ci-budget.md「鍵」）");
    say("鍵がまだ無いので数えていない。routines/ci-budget.md「鍵」を見る。");
    return;
  }
  const now = new Date();
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
  const month = `${y}-${String(m).padStart(2, "0")}`;
  const data = JSON.parse(gh(["api", "-X", "GET", `users/${owner}/settings/billing/usage`, "-f", `year=${y}`, "-f", `month=${m}`], token));
  const publicCache = new Map();
  const isPublic = (repo) => {
    if (!publicCache.has(repo)) {
      // 公開リポジトリは鍵なしでも読める。読めなければ非公開として数える（多めに数える側に倒す）
      let pub = false;
      try { pub = JSON.parse(gh(["api", `repos/${owner}/${repo}`])).private === false; } catch { pub = false; }
      publicCache.set(repo, pub);
    }
    return publicCache.get(repo);
  };
  const s = summarize(data.usageItems, isPublic, now);
  const text = body(s, month);
  say(text);
  const issueRepo = opt("--issue", process.env.GITHUB_REPOSITORY);
  if (!issueRepo) return;
  const open = gh(["issue", "list", "-R", issueRepo, "--state", "open", "--search", `"${TITLE}" in:title`, "--json", "number,title", "--jq", `.[] | select(.title == "${TITLE}") | .number`]).trim().split("\n")[0];
  if (s.warn) {
    if (open) gh(["issue", "edit", open, "-R", issueRepo, "--body", text]);
    else gh(["issue", "create", "-R", issueRepo, "--title", TITLE, "--body", text]);
  } else if (open) {
    gh(["issue", "close", open, "-R", issueRepo, "--comment", `${month}: 無料枠の ${Math.round(s.ratio * 100)}%・見込み ${Math.round(s.projected * 100)}% に下がったので閉じます（自動）`]);
  }
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
