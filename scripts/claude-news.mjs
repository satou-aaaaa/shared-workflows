// Claude Code の新機能（changelog の「Added」）を、直近 DAYS 日ぶん Markdown で出す（Claude は使わない。どの AI でも人でも使える）。
// 使い方（リポジトリの一番上で）:
//   node scripts/claude-news.mjs --self-test  見分け方そのものの検査（ネットを使わない。Lint・check.sh）
//   node scripts/claude-news.mjs              公式 changelog を読んで Markdown を出す（claude-news.yml が Issue にする）
//     環境変数 TODAY=YYYY-MM-DD で今日を替えられる（試すとき）
// 出典: https://code.claude.com/docs/en/changelog.md（公式。GitHub の CHANGELOG.md から作られるページ）
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export const DAYS = 9; // 週1で回し、取りこぼしと重なりを許す（Issue の本文は毎回置き換えるので重なっても害は無い）
export const URL_CHANGELOG = 'https://code.claude.com/docs/en/changelog.md';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const toIso = (s) => {
  const m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(s.trim());
  const mi = m ? MONTHS.indexOf(m[1]) : -1;
  return mi < 0 ? null : `${m[3]}-${String(mi + 1).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`;
};

// changelog を {version, date, added[]} の並びにする。形が読めなければ throw（黙って空にしない）
export function parse(text) {
  const lines = text.split('\n');
  const out = [];
  let cur = null;
  let inAdded = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const v = /^\*\*(\d+\.\d+\.\d+)\*\*\s*$/.exec(l);
    if (v) {
      const date = toIso(lines.slice(i + 1, i + 4).find((x) => x.trim()) || '');
      cur = { version: v[1], date, added: [] };
      out.push(cur);
      inAdded = false;
      continue;
    }
    if (!cur) continue;
    if (/^\*\*[A-Za-z ]+\*\*\s*$/.test(l)) inAdded = l.trim() === '**Added**';
    else if (inAdded && /^\* /.test(l)) cur.added.push(l.slice(2).trim());
  }
  if (out.length === 0 || out.some((e) => !e.date)) throw new Error('changelog の形が読めない（バージョンか日付の行が変わった？）');
  return out;
}

export function render(entries, today, days = DAYS) {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - days);
  const since = from.toISOString().slice(0, 10);
  const recent = entries.filter((e) => e.date >= since);
  const items = recent.filter((e) => e.added.length);
  const vers = recent.length ? `${recent[recent.length - 1].version}〜${recent[0].version}` : 'なし';
  const lines = [
    `<!-- claude-news: ${items.reduce((n, e) => n + e.added.length, 0)} -->`,
    `# Claude Code の新機能（${since}〜${today}）`,
    '',
    `出典: [公式 changelog](${URL_CHANGELOG})。見た版: ${vers}。「Added」だけを抜いた自動の一覧（直しは省く）。`,
    '',
  ];
  if (!items.length) lines.push('この期間に追加された機能はありません。');
  for (const e of items) {
    lines.push(`## ${e.version}（${e.date}）`, ...e.added.map((a) => `- ${a}`), '');
  }
  lines.push('---', '週次の見直しの回（routines/routine-review.md 9）が読み、このプロジェクトで使えるものを報告する。');
  return lines.join('\n') + '\n';
}

function selfTest() {
  const sample = [
    '# Claude Code changelog', '', '**2.1.345**', '', 'December 10, 2026', '', '**Added**', '',
    '* Added A', '* Added B', '', '**Fixed**', '', '* Fixed C', '',
    '**2.1.340**', '', 'December 8, 2026', '', '**Fixed**', '', '* Fixed D', '',
    '**2.1.300**', '', 'October 1, 2026', '', '**Added**', '', '* Old feature', '',
  ].join('\n');
  const e = parse(sample);
  assert.equal(e.length, 3);
  assert.deepEqual(e[0].added, ['Added A', 'Added B']);
  assert.equal(e[1].added.length, 0);
  const md = render(e, '2026-12-11');
  assert.match(md, /^<!-- claude-news: 2 -->/);
  assert.match(md, /Added A/);
  assert.doesNotMatch(md, /Fixed C|Old feature/);
  assert.match(md, /2\.1\.340〜2\.1\.345/);
  assert.match(render(e, '2027-03-01'), /この期間に追加された機能はありません/);
  assert.throws(() => parse('何もない'), /形が読めない/);
  console.log('claude-news self-test: ok');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) selfTest();
  else {
    const res = await fetch(URL_CHANGELOG, { headers: { 'user-agent': 'shared-workflows-claude-news' } });
    if (!res.ok) throw new Error(`changelog を読めない: HTTP ${res.status}`);
    const today = process.env.TODAY || new Date().toISOString().slice(0, 10);
    process.stdout.write(render(parse(await res.text()), today));
  }
}
