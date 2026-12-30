// 有料サービスの「やることの一覧（docs/roadmap.md）」が細っていないかを、AI を使わずに見る。
// 毎日の回（routines/service-improve.md）が最初に回す。「次にやる」が少ない・広い調査が30日ない → その日は実装の代わりに広い調査をする。
// 使い方: node scripts/service-backlog.mjs [--dir <clone を並べたフォルダ>] [--today YYYY-MM-DD] [--self-test]
//   --dir が無ければ gh api で各リポジトリの docs/roadmap.md を読む（gh が要る）。
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 回す対象は services.txt（1行1つ。リポジトリの名前を並べた一覧は repos.txt と services.txt だけに置く＝check-repo-lists.mjs）
const SERVICES_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'services.txt');
export const REPOS = readFileSync(SERVICES_FILE, 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
export const MIN_ITEMS = 5;       // 実装できる項目がこれ未満なら、広い調査の日
export const WIDE_DAYS = 30;      // 広い調査の記録がこの日数より古ければ、広い調査の日
const WAITING = /【(聞く|お金|鍵|外への送信|個人情報|法令)】/; // satou さんの答え待ちの項目は「実装できる」に数えない

const section = (text, head) => {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.startsWith(`## ${head}`));
  if (i < 0) return [];
  const out = [];
  for (const l of lines.slice(i + 1)) { if (l.startsWith('## ')) break; out.push(l); }
  return out;
};

export function parseRoadmap(text) {
  const next = section(text, '次にやる').filter((l) => /^\d+\.\s/.test(l));
  const actionable = next.filter((l) => !WAITING.test(l) && !/済み（PR/.test(l) && !/^\d+\.\s*✅/.test(l));
  const done = section(text, '済み');
  const dates = done.map((l) => /^- (\d{4}-\d{2}-\d{2})/.exec(l)?.[1]).filter(Boolean).sort();
  const wide = done.map((l) => /^- (\d{4}-\d{2}-\d{2}) 広い調査/.exec(l)?.[1]).filter(Boolean).sort();
  return { items: next.length, actionable: actionable.length, lastDone: dates.at(-1) ?? null, lastWide: wide.at(-1) ?? null };
}

const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function judge(info, today) {
  if (!info) return { wide: true, why: 'docs/roadmap.md が読めない（作る。月1の見直しの 1〜2 から）' };
  const why = [];
  if (info.actionable < MIN_ITEMS) why.push(`実装できる項目が${info.actionable}件（${MIN_ITEMS}件未満）`);
  if (!info.lastWide) why.push('広い調査の記録が無い');
  else if (days(info.lastWide, today) > WIDE_DAYS) why.push(`広い調査が${days(info.lastWide, today)}日前（${WIDE_DAYS}日より古い）`);
  return { wide: why.length > 0, why: why.join('・') };
}

const readLocal = (dir, repo) => { const p = `${dir}/${repo}/docs/roadmap.md`; return existsSync(p) ? readFileSync(p, 'utf8') : null; };
const readGh = (repo) => {
  try {
    const j = execFileSync('gh', ['api', `repos/satou-aaaaa/${repo}/contents/docs/roadmap.md`, '--jq', '.content'], { encoding: 'utf8' });
    return Buffer.from(j.replace(/\s/g, ''), 'base64').toString('utf8');
  } catch { return null; }
};

export function report(texts, today) {
  const rows = [];
  for (const repo of REPOS) {
    const info = texts[repo] ? parseRoadmap(texts[repo]) : null;
    rows.push({ repo, info, ...judge(info, today) });
  }
  const md = ['| リポジトリ | 次にやる | 実装できる | 最後の済み | 広い調査 | 判定 |', '| --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.repo} | ${r.info?.items ?? '-'} | ${r.info?.actionable ?? '-'} | ${r.info?.lastDone ?? '-'} | ${r.info?.lastWide ?? 'なし'} | ${r.wide ? `広い調査の日：${r.why}` : '実装してよい'} |`)];
  return { rows, text: md.join('\n') + `\nWIDE: ${rows.filter((r) => r.wide).map((r) => r.repo).join(',') || 'なし'}` };
}

function selfTest() {
  const errors = [];
  const ok = (c, m) => { if (!c) errors.push(m); };
  const sample = `# x
## 次にやる（上から順に）
0. **【聞く】フォーム**：待ち
0. **途中でログイン**：済み（PR #1）
9. ✅（2026-12-22 実装）**済みの印だけの項目**
1. **印刷**
2. **集計**
3. **検索**
### 小見出しの下の箇条書きは数えない
- 数えない
## 済み
- 2026-12-15 広い調査：x
- 2026-12-10 何か
## 別
1. **ここは別の節**
`;
  const a = parseRoadmap(sample);
  ok(a.items === 6, `項目の数: ${a.items}（別の節を数えた・小見出しの箇条書きを数えた）`);
  ok(a.actionable === 3, `実装できる: ${a.actionable}（【聞く】・済み（PR・先頭が ✅ の項目を除く）`);
  ok(a.lastDone === '2026-12-15' && a.lastWide === '2026-12-15', `日付: ${a.lastDone} ${a.lastWide}`);
  ok(judge(a, '2026-12-16').wide && /3件/.test(judge(a, '2026-12-16').why), '実装できる3件で広い調査にならない');
  const rich = { items: 9, actionable: 8, lastDone: '2026-12-15', lastWide: '2026-12-10' };
  ok(!judge(rich, '2026-12-16').wide, '十分あって調査も新しいのに広い調査になった');
  ok(judge(rich, '2027-01-20').wide && /41日前/.test(judge(rich, '2027-01-20').why), '41日前の調査が古いと言われない');
  ok(judge({ ...rich, lastWide: null }, '2026-12-16').wide, '広い調査の記録が無いのに通った');
  ok(judge(null, '2026-12-16').wide, '読めない roadmap を黙って通した（黙って直さない）');
  const r = report({ 'teigaku-flow': sample }, '2026-12-16');
  ok(REPOS.length >= 1 && !REPOS.includes('ai-manga-shi'), `services.txt の数: ${REPOS.length}`);
  ok(/WIDE: .*teigaku-flow/.test(r.text) && /WIDE: .*zairyu-kigen/.test(r.text), '読めないリポジトリが WIDE に出ない');
  if (errors.length) { console.error(errors.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
  console.log('service-backlog self-test ok');
}

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
if (import.meta.url === `file://${process.argv[1]}`) {
  if (argv.includes('--self-test')) selfTest();
  else {
    const dir = opt('--dir');
    const today = opt('--today') ?? new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const texts = Object.fromEntries(REPOS.map((r) => [r, dir ? readLocal(dir, r) : readGh(r)]));
    console.log(report(texts, today).text);
  }
}
