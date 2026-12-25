// 全リポジトリの開いた ci-failure の Issue を探し、そのリポジトリの見回り（CI failure issue の workflow_dispatch）を起こす（Claude は使わない）。
// きっかけ: 2026-12-01 carcassonne-research #332。test は次のコミットで緑に戻ったのに、Issue が11時間開いたままだった。
//   成功の知らせ（workflow_run の success）ではジョブを起こさず、閉じるのは各リポジトリの6時間ごとの見回り（schedule）に任せている（#530）。
//   ところが GitHub は混むと schedule の回を遅らせ・落とす（公式 Events that trigger workflows「schedule」:
//   "If the load is sufficiently high enough, some queued jobs may be dropped."）。11/27〜12/1 は1日4回のはずが2回・2時間以上遅れ、
//   12/1 02:48 UTC の回を最後に22時間1回も来なかった（全リポジトリ同じ）。incidents/2026-12-02-ci-failure-issue-left-open.md
// ここでは schedule だけに頼らず、shared-workflows の main への push（1日に何回もある）でも起こす（ci-failure-sweep.yml）。
// 実行機を無駄に使わないよう、起こすのは「開いた Issue があり、その見回りが MIN_AGE_H 時間以上動いていない」リポジトリだけ。
// 使い方: GH_TOKEN=<全リポジトリの Actions を起こせる鍵> OWNER=satou-aaaaa node scripts/ci-failure-sweep.mjs
//         node scripts/ci-failure-sweep.mjs --self-test   （決め方だけを調べる。Lint）
import { makeApi, searchIssues } from './gh-api.mjs';
import { readRepos } from './repos.mjs';

// shared-workflows 自身の見回りは watch-failures.yml。ほかは各リポジトリの呼び出し側 ci-failure-issue.yml
export const sweepFile = (repo) => (repo === 'shared-workflows' ? 'watch-failures.yml' : 'ci-failure-issue.yml');

// issues: [{repo}]・lastSweep: { repo: ISO 時刻 | null }。起こすリポジトリの名前を返す
export function pickRepos(issues, lastSweep, now, minAgeH) {
  const repos = [...new Set(issues.map((i) => i.repo))].sort();
  return repos.filter((r) => {
    const t = lastSweep[r];
    return !t || now - Date.parse(t) >= minAgeH * 3600 * 1000;
  });
}

// 非公開リポジトリの開いた ci-failure の Issue。search/issues は、鍵が Issues を読めない非公開リポジトリを黙って返さない
// （2026-12-25 last-tell-godot の Issue 4件が「開いた Issue 6件（5本）」に入らず、見回りが一度も起きなかった）。
// repos.txt の private を1本ずつ読み、読めなかったものは unreadable に返す（呼ぶ側が警告に出す）。
export async function privateIssues(api, owner, names) {
  const issues = [], unreadable = [];
  for (const name of names) {
    let j;
    try { j = await api(`repos/${owner}/${name}/issues?labels=ci-failure&state=open&per_page=100`, { nullOn404: true }); } catch { j = null; }
    if (!Array.isArray(j)) { unreadable.push(name); continue; }
    for (const it of j) if (!it.pull_request) issues.push({ ...it, repo: name });
  }
  return { issues, unreadable };
}

// 見回りを起こす（workflow_dispatch）。GitHub 側の一時的な失敗（5xx・接続が切れた）は少し待って3回まで試す。
// GitHub の REST API の手引き（Troubleshooting the REST API・Best practices）は、5xx は一時的なことがあり、間をあけて試し直すよう勧めている。
// 返す kind: ok／github（3回とも GitHub 側の失敗）／token（401・403：鍵の権限）／caller（404・422：呼び出し側に workflow_dispatch が無い）／other
export async function dispatchWithRetry(send, { tries = 3, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last = '';
  for (let i = 1; i <= tries; i++) {
    let status;
    try { ({ status } = await send()); } catch (e) { last = e.name === 'TimeoutError' ? '30秒で応答なし' : e.message; status = 0; }
    if (status === 204) return { ok: true, kind: 'ok', tries: i, detail: '204' };
    if (status) last = String(status);
    const transient = status === 0 || status >= 500;
    if (!transient) return { ok: false, kind: status === 401 || status === 403 ? 'token' : status === 404 || status === 422 ? 'caller' : 'other', tries: i, detail: last };
    if (i < tries) await wait(2000 * i);
  }
  return { ok: false, kind: 'github', tries, detail: last };
}

export const reason = {
  github: 'GitHub 側の一時的な失敗（3回試してもだめ）。次の見回りの回でまた起こす',
  token: '鍵 TEMPLATE_SYNC_TOKEN に Actions: Read and write が要る',
  caller: '呼び出し側の ci-failure-issue.yml に workflow_dispatch が要る',
  other: '想定していない応答',
};

function selfTest() {
  const now = Date.parse('2026-12-02T01:00:00Z');
  const issues = [{ repo: 'b' }, { repo: 'a' }, { repo: 'b' }, { repo: 'c' }];
  const got = pickRepos(issues, { a: '2026-12-01T23:30:00Z', b: '2026-12-01T20:00:00Z', c: null }, now, 3);
  const want = ['b', 'c'];
  if (JSON.stringify(got) !== JSON.stringify(want)) { console.error(`✗ ci-failure-sweep: ${JSON.stringify(got)} を返した（${JSON.stringify(want)} のはず）`); process.exit(1); }
  if (sweepFile('shared-workflows') !== 'watch-failures.yml' || sweepFile('x') !== 'ci-failure-issue.yml') { console.error('✗ ci-failure-sweep: 見回りのファイル名'); process.exit(1); }
  // 起こす呼び出しの読み直しと理由の分け方（2026-12-07 GitHub の 500 1回で「鍵の権限」と誤って赤になった件）
  const seq = (codes) => { let i = 0; return async () => { const c = codes[i++]; if (c instanceof Error) throw c; return { status: c }; }; };
  const noWait = async () => {};
  const cases = [
    [[500, 204], { ok: true, kind: 'ok', tries: 2 }],
    [[502, 503, 500], { ok: false, kind: 'github', tries: 3 }],
    [[new Error('reset'), 204], { ok: true, kind: 'ok', tries: 2 }],
    [[403], { ok: false, kind: 'token', tries: 1 }],
    [[404], { ok: false, kind: 'caller', tries: 1 }],
  ];
  return (async () => {
    const fake = async (path) => (path.includes('/open-one/') ? [{ number: 1 }, { number: 2, pull_request: {} }] : path.includes('/none/') ? [] : null);
    const pi = await privateIssues(fake, 'o', ['open-one', 'none', 'hidden']);
    if (pi.issues.length !== 1 || pi.issues[0].repo !== 'open-one' || JSON.stringify(pi.unreadable) !== '["hidden"]') { console.error(`✗ ci-failure-sweep: 非公開の Issue の読み方 ${JSON.stringify(pi)}`); process.exit(1); }
    for (const [codes, want] of cases) {
      const got = await dispatchWithRetry(seq(codes), { wait: noWait });
      const g = { ok: got.ok, kind: got.kind, tries: got.tries };
      if (JSON.stringify(g) !== JSON.stringify(want)) { console.error(`✗ ci-failure-sweep: ${JSON.stringify(codes.map(String))} → ${JSON.stringify(g)}（${JSON.stringify(want)} のはず）`); process.exit(1); }
    }
    console.log('✓ ci-failure-sweep の決め方・読み直し');
  })();
}

async function main() {
  const owner = process.env.OWNER || 'satou-aaaaa';
  const minAgeH = Number(process.env.MIN_AGE_H || 3);
  const token = process.env.GH_TOKEN || '';
  if (!token) { console.error('::error::GH_TOKEN が空（環境 template-sync の TEMPLATE_SYNC_TOKEN）'); process.exit(1); }
  const api = makeApi(token);
  const issues = await searchIssues(api, `user:${owner} label:ci-failure is:issue is:open`, 'issue');
  const priv = await privateIssues(api, owner, readRepos().filter((r) => r.kind === 'private').map((r) => r.name));
  const seen = new Set(issues.map((i) => `${i.repo}#${i.number}`));
  for (const it of priv.issues) if (!seen.has(`${it.repo}#${it.number}`)) issues.push(it);
  // Issue を読めない非公開リポジトリ（鍵に Issues: Read が無い）は、Issue があるかもしれないものとして、見回りだけ起こす（Actions の権限だけで足りる）。
  // 見回りの無いリポジトリ（workflow が 404）は飛ばす。起こす間隔は、ふだんの schedule（6時間）に合わせて長くする
  if (priv.unreadable.length) console.log(`::warning title=非公開リポジトリの Issue を読めない::${priv.unreadable.join(' ')}（鍵 TEMPLATE_SYNC_TOKEN に Issues: Read があれば、Issue のあるものだけ起こせる。今は見回りだけ6時間おきに起こす）`);
  const lastSweep = {};
  const blind = new Set();
  for (const repo of [...new Set([...issues.map((i) => i.repo), ...priv.unreadable])]) {
    const j = await api(`repos/${owner}/${repo}/actions/workflows/${sweepFile(repo)}/runs?per_page=20`, { nullOn404: true });
    if (!j && priv.unreadable.includes(repo)) continue; // 見回りの workflow が無い
    if (priv.unreadable.includes(repo) && !issues.some((i) => i.repo === repo)) blind.add(repo);
    const runs = (j?.workflow_runs || []).filter((r) => r.event === 'schedule' || r.event === 'workflow_dispatch');
    lastSweep[repo] = runs[0]?.created_at || null;
  }
  const known = issues.filter((i) => !blind.has(i.repo));
  const pick = [...new Set([
    ...pickRepos(known, lastSweep, Date.now(), minAgeH),
    ...pickRepos([...blind].map((repo) => ({ repo })), lastSweep, Date.now(), Math.max(minAgeH, 6)),
  ])];
  console.log(`開いた ci-failure の Issue ${known.length} 件（${new Set(known.map((i) => i.repo)).size} 本）、Issue を読めない非公開 ${blind.size} 本。見回りを起こす: ${pick.join(' ') || 'なし'}`);
  const fails = {};
  for (const repo of pick) {
    const r = await dispatchWithRetry(() => fetch(`https://api.github.com/repos/${owner}/${repo}/actions/workflows/${sweepFile(repo)}/dispatches`, {
      method: 'POST',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ref: 'main' }),
      signal: AbortSignal.timeout(30000),
    }));
    if (r.ok) { console.log(`✓ ${repo}: 見回りを起こした${r.tries > 1 ? `（${r.tries}回目）` : ''}`); continue; }
    (fails[r.kind] ||= []).push(repo);
    console.log(`::warning::${repo}: 見回りを起こせなかった（${r.detail}）。${reason[r.kind]}`);
  }
  // 1本も起こせず、その中に鍵の権限・呼び出し側の抜け（直すまで続く）があれば、ジョブを赤にして Watch failures の Issue にする（黙って何もしない状態にしない）。
  // GitHub 側の一時的な失敗だけなら赤にしない：この見回りは main への push と30分ごとに動き、次の回でまた起こす（2026-12-07 incidents/2026-12-07-ci-failure-sweep-github-500.md）
  const lasting = Object.entries(fails).filter(([k]) => k !== 'github');
  const failedAll = Object.values(fails).flat().length === pick.length;
  if (pick.length && failedAll && lasting.length) { console.error(`::error::見回りを起こせなかった: ${lasting.map(([k, rs]) => `${rs.join(' ')}（${reason[k]}）`).join('／')}`); process.exit(1); }
  if (fails.github) console.log(`::notice::${fails.github.join(' ')}: ${reason.github}`);
}

if (process.argv.includes('--self-test')) await selfTest();
else await main();
