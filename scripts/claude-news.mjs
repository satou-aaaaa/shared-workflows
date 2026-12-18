// Claude Code の新機能（changelog の「Added」）を、直近 DAYS 日ぶん Markdown で出す（Claude は使わない。どの AI でも人でも使える）。
// 使い方（リポジトリの一番上で）:
//   node scripts/claude-news.mjs --self-test  見分け方そのものの検査（ネットを使わない。Lint・check.sh）
//   node scripts/claude-news.mjs              公式 changelog を読んで Markdown を出す（claude-news.yml が Issue にする）
//     環境変数 TODAY=YYYY-MM-DD で今日を替えられる（試すとき）
// 出典: https://code.claude.com/docs/en/changelog.md（公式。GitHub の CHANGELOG.md から作られるページ）
//   と Anthropic 自身の発信（FEEDS: claude.dev ブログ・claude.com の記事・anthropic.com/engineering）。
//   記事の側は、読めなくても changelog の一覧は出す（読めなかった出典は本文に書く）。
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export const DAYS = 9; // 週1で回し、取りこぼしと重なりを許す（Issue の本文は毎回置き換えるので重なっても害は無い）
export const URL_CHANGELOG = 'https://code.claude.com/docs/en/changelog.md';
export const ARTICLE_DAYS = 14; // 記事は changelog より出る間隔が長いので広めに見る
// 開発者向けでない記事（顧客事例・業界別の発表など）を claude.com の記事から省く言葉
export const DEV_WORDS = /Claude Code|agent|MCP|skill|plugin|SDK|API|developer|engineer|best practice|context|harness|eval|workflow|automation|verification|Managed Agents|mods|artifact/i;
export const FEEDS = [
  { name: 'claude.dev ブログ（Anthropic の開発者の記事・Playbooks）', url: 'https://claude.dev/rss.xml', kind: 'rss' },
  { name: 'claude.com の記事（開発者向けだけ）', url: 'https://claude.com/blog/rss.xml', kind: 'rss', filter: DEV_WORDS },
  { name: 'Anthropic Engineering ページ（日付なし・新しい順の先頭。research の記事も混ざる）', url: 'https://www.anthropic.com/engineering', kind: 'engineering', limit: 6 },
];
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

const unesc = (t) => t.replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const tag = (block, name) => {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(block);
  return m ? unesc(m[1].replace(/<!\[CDATA\[|\]\]>/g, '')) : '';
};

// RSS 2.0 を {title, link, date, creator}[] にする。item が1つも無ければ throw（形が変わったことに気づくため）
export function parseRss(xml) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const d = new Date(tag(m[1], 'pubDate'));
    return { title: tag(m[1], 'title'), link: tag(m[1], 'link'), date: Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10), creator: tag(m[1], 'dc:creator') };
  });
  if (!items.length || items.some((i) => !i.title || !i.link)) throw new Error('RSS の形が読めない（item・title・link が変わった？）');
  return items;
}

// anthropic.com/engineering の一覧ページから {title, link} を新しい順に取る（日付は載っていない）
export function parseEngineering(html) {
  const out = [];
  for (const m of html.matchAll(/<a class="[^"]*metaTitleLink[^"]*" href="(\/[^"]+)">([^<]+)<\/a>/g)) {
    out.push({ title: unesc(m[2]), link: new URL(m[1], 'https://www.anthropic.com').href, date: null, creator: '' });
  }
  if (!out.length) throw new Error('engineering の一覧が読めない（ページの作りが変わった？）');
  return out;
}

export function renderArticles(sections, today, days = ARTICLE_DAYS) {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - days);
  const since = from.toISOString().slice(0, 10);
  const lines = [`## Anthropic の発信（記事。${since}〜${today}）`, ''];
  for (const sec of sections) {
    lines.push(`### ${sec.name}`);
    if (sec.error) { lines.push(`読めなかった: ${sec.error}（出典の URL: ${sec.url}）`, ''); continue; }
    let items = sec.items;
    if (sec.filter) items = items.filter((i) => sec.filter.test(i.title));
    items = sec.limit ? items.slice(0, sec.limit) : items.filter((i) => i.date && i.date >= since);
    if (!items.length) lines.push('この期間の新しい記事はありません。');
    for (const i of items) lines.push(`- ${i.date ? `${i.date} ` : ''}[${i.title}](${i.link})${i.creator ? `（${i.creator}）` : ''}`);
    lines.push('');
  }
  return lines;
}

export function render(entries, today, days = DAYS, articleLines = []) {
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
  if (articleLines.length) lines.push('', ...articleLines);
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
  const rss = parseRss('<rss><channel><title>x</title><item><title>A &amp; B</title><link>https://e/a</link><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate><dc:creator>Z</dc:creator></item><item><title>Old</title><link>https://e/o</link><pubDate>Tue, 01 Sep 2026 12:00:00 GMT</pubDate></item><item><title>Customer story</title><link>https://e/c</link><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate></item></channel></rss>');
  assert.equal(rss.length, 3);
  assert.equal(rss[0].title, 'A & B');
  assert.equal(rss[0].date, '2026-12-16');
  assert.throws(() => parseRss('<rss></rss>'), /RSS の形が読めない/);
  const eng = parseEngineering('<a class="x_metaTitleLink" href="/engineering/foo">Foo &amp; bar</a><a class="x_metaTitleLink" href="/research/baz">Baz</a>');
  assert.deepEqual(eng.map((i) => i.link), ['https://www.anthropic.com/engineering/foo', 'https://www.anthropic.com/research/baz']);
  assert.throws(() => parseEngineering('<html></html>'), /一覧が読めない/);
  const art = renderArticles([
    { name: 'S1', url: 'u1', items: rss, filter: /A|Old/ },
    { name: 'S2', url: 'u2', items: eng, limit: 1 },
    { name: 'S3', url: 'u3', error: 'HTTP 500' },
  ], '2026-12-18').join('\n');
  assert.match(art, /2026-12-16 \[A & B\]\(https:\/\/e\/a\)（Z）/);
  assert.doesNotMatch(art, /Old|Customer story|Baz/); // 古い・フィルタ外・limit 外
  assert.match(art, /Foo & bar/);
  assert.match(art, /読めなかった: HTTP 500/);
  assert.match(render(e, '2026-12-11', DAYS, ['## 記事']), /## 記事/);
  console.log('claude-news self-test: ok');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) selfTest();
  else {
    const res = await fetch(URL_CHANGELOG, { headers: { 'user-agent': 'shared-workflows-claude-news' } });
    if (!res.ok) throw new Error(`changelog を読めない: HTTP ${res.status}`);
    const today = process.env.TODAY || new Date().toISOString().slice(0, 10);
    const changelog = parse(await res.text());
    // 記事の出典は1つ読めなくても止めない（読めなかったことを本文に書く）
    const sections = [];
    for (const f of FEEDS) {
      try {
        const r = await fetch(f.url, { headers: { 'user-agent': 'shared-workflows-claude-news' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const body = await r.text();
        sections.push({ ...f, items: f.kind === 'rss' ? parseRss(body) : parseEngineering(body) });
      } catch (e) {
        sections.push({ ...f, error: e.message });
      }
    }
    process.stdout.write(render(changelog, today, DAYS, renderArticles(sections, today)));
  }
}
