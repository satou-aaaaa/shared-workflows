// 研究リポジトリの週次まとめ（research-weekly.yml）。Claude は使わない。
// 前は AI の定期実行（週次の研究進捗まとめ、日曜 20:45）が同じことを読んで要約していた。
// 決まった集計なのでスクリプトにした（routines/common.md「定型作業は原則スクリプト」、2026-12-07 satou さん）。
// 使い方: GH_TOKEN=... node scripts/research-weekly.mjs [日数=7] > body.md
//         node scripts/research-weekly.mjs --self-test
// 各リポジトリで: 7日間にマージした PR、docs/BACKLOG.md の「状態」の変わったもの（済み・作業中・保留・新しい項目）。
// 保留は「保留の理由」を添える（satou さんの判断が要るかもしれないもの）。読めなかったものは「確かめられなかった」に書く。
import { makeApi, searchIssues, reportUsage } from './gh-api.mjs';

export const REPOS = ['carcassonne-research', 'gem-merchant-research', 'isle-routes-research'];
const OWNER = process.env.OWNER || 'satou-aaaaa';

// BACKLOG.md の `## R-001 題` と、その下の `- 状態:`・`- 結果:`・`- 保留の理由:` を読む
export function parseBacklog(md) {
  const items = new Map();
  let cur = null;
  for (const line of (md || '').split('\n')) {
    const h = line.match(/^## (R-\d+)\s+(.*)$/);
    if (h) { cur = { id: h[1], title: h[2].trim() }; items.set(cur.id, cur); continue; }
    if (/^## /.test(line)) { cur = null; continue; }
    const f = cur && line.match(/^- (状態|結果|保留の理由):\s*(.*)$/);
    if (f) cur[{ 状態: 'state', 結果: 'result', 保留の理由: 'hold' }[f[1]]] = f[2].trim();
  }
  return items;
}

// 前と今の BACKLOG を比べ、週の動きを出す
export function diffBacklog(before, now) {
  const out = { done: [], working: [], held: [], added: [] };
  for (const it of now.values()) {
    const old = before.get(it.id);
    if (!old) out.added.push(it);
    if (it.state === '済み' && old?.state !== '済み') out.done.push(it);
    if (it.state === '作業中') out.working.push(it);
    if (it.state === '保留') out.held.push({ ...it, isNew: old?.state !== '保留' });
  }
  return out;
}

export function render(repo, prs, d) {
  const L = [`### ${repo}`, ''];
  // 研究の PR（題に R-番号）だけ並べ、ほか（ページの直し・棋譜の自動取り込みなど）は数だけ。98件並ぶと読めなかった（2026-12-07 の初回）
  const research = prs.filter((p) => /R-\d+/.test(p.title));
  L.push(prs.length ? `- マージした PR: ${prs.length} 件（研究 ${research.length}・ほか ${prs.length - research.length}）` : '- マージした PR: なし');
  for (const p of research) L.push(`  - [#${p.number}](${p.html_url}) ${p.title}`);
  for (const it of d.done) L.push(`- ✅ 済み ${it.id} ${it.title}${it.result ? ` — ${it.result}` : ''}`);
  for (const it of d.working) L.push(`- 🔧 作業中 ${it.id} ${it.title}`);
  for (const it of d.added.filter((i) => i.state !== '済み')) L.push(`- ➕ 新しい項目 ${it.id} ${it.title}（${it.state || '状態なし'}）`);
  for (const it of d.held) L.push(`- ⏸ 保留${it.isNew ? '（今週から）' : ''} ${it.id} ${it.title}${it.hold ? ` — 再開の条件: ${it.hold}` : ''}`);
  L.push('');
  return L.join('\n');
}

function selfTest() {
  const before = parseBacklog('## R-001 A\n- 状態: 作業中\n## R-002 B\n- 状態: 次\n');
  const now = parseBacklog('# 一覧\n## R-001 A\n- 状態: 済み\n- 結果: #5 効いた\n## R-002 B\n- 状態: 保留\n- 保留の理由: 計算が重い\n## R-003 C\n- 状態: 作業中\n');
  const d = diffBacklog(before, now);
  const ok = d.done.length === 1 && d.done[0].result === '#5 効いた' && d.held[0]?.hold === '計算が重い' && d.held[0].isNew
    && d.working.map((i) => i.id).join() === 'R-003' && d.added.map((i) => i.id).join() === 'R-003'
    && render('x', [], d).includes('再開の条件: 計算が重い')
    && render('x', [{ number: 1, title: 'R-001 学ぶ', html_url: 'u' }, { number: 2, title: '棋譜を受け取る（自動）', html_url: 'u' }], d).includes('研究 1・ほか 1')
    && !render('x', [{ number: 2, title: '棋譜を受け取る（自動）', html_url: 'u' }], d).includes('#2');
  console.log(ok ? '✓ research-weekly: BACKLOG の読み分けと比べ方' : '✗ research-weekly: BACKLOG の読み分けと比べ方');
  process.exit(ok ? 0 : 1);
}

async function main() {
  const days = Number(process.argv[2] || 7);
  const since = new Date(Date.now() - days * 86400e3);
  const sinceDay = since.toISOString().slice(0, 10);
  const api = makeApi();
  const parts = [];
  const errors = [];
  for (const repo of REPOS) {
    try {
      const prs = await searchIssues(api, `repo:${OWNER}/${repo} is:pr is:merged merged:>=${sinceDay}`, 'pr');
      const now = await api(`repos/${OWNER}/${repo}/contents/docs/BACKLOG.md`, { raw: true, nullOn404: true });
      const old = await api(`repos/${OWNER}/${repo}/commits?path=docs/BACKLOG.md&until=${since.toISOString()}&per_page=1`);
      const before = old[0] ? await api(`repos/${OWNER}/${repo}/contents/docs/BACKLOG.md?ref=${old[0].sha}`, { raw: true, nullOn404: true }) : '';
      parts.push(render(repo, prs, diffBacklog(parseBacklog(before), parseBacklog(now))));
    } catch (e) {
      errors.push(`${repo}（${e.message}）`);
    }
  }
  console.log(parts.join('\n'));
  for (const e of errors) console.log(`（確かめられなかった: ${e}）`);
  reportUsage('研究の週次まとめ');
}

if (process.argv[2] === '--self-test') selfTest();
else await main();
