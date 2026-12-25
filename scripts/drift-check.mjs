// ひな形（template/）からのずれを、全リポジトリについて1行ずつ出す（Claude は使わない。どの AI でも人でも使える）。
// 使い方: node scripts/drift-check.mjs            （トークンなしでも動くが、GitHub の回数制限が厳しい）
//         GH_TOKEN=$(gh auth token) node scripts/drift-check.mjs
//         LOCAL_ROOT=~/src node scripts/drift-check.mjs   （手元の clone（~/src/<リポジトリ名>）を見る。ネットにつながらないとき）
// 週次まとめ（weekly-summary.yml）が「ひな形からのずれ」の節に載せる。出た行は、そのリポジトリで直す PR を作るか、
// ずれてよい理由があれば scripts/drift-allow.json に理由つきで足す（理由の無い許しは置かない）。
// 見るもの:
//   - 全リポジトリにあるはずのファイル（AGENTS.md・CLAUDE.md・scripts/setup.sh・.claude/settings.json・.coderabbit.yaml）
//   - AGENTS.md の節（「push する前の確認」「共通のきまり」）と、CLAUDE.md が AGENTS.md を指すこと（4KB 超を @ で取り込まない）
//   - 全リポジトリで呼ぶはずの共通部品（ci-failure-issue・secret-scan・branch-cleanup・labels・setup-check）
//   - 共通部品の呼び出しが @main 以外を指している・もう無い部品を呼んでいる
//   - ci-failure-issue の呼び出しに見回り（schedule）が無い・main で動くワークフローの名前が workflows: に無い
//   - ゲーム（index.html・sw.js・qa/run.mjs がある）の QA が共通部品 game-qa を呼んでいない
//   - link-check の呼び出しに、main への push で動き直す設定が無い（incidents/2026-11-05-link-check-not-rerun-on-main.md）
//   - link-check が調べる .md に、すぐ後ろに全角の字が続く URL がある（incidents/2026-11-08-link-check-wide-char-after-url.md）
//   - Playwright を入れるジョブの timeout-minutes が 20 より短い（ファイル名によらず全部のワークフローを見る。入れる段階だけで9分かかる日がある。incidents/2026-11-05-qa-timeout-slow-install.md・2026-11-07-tenbin-check-timeout.md）
//   - Playwright の部品を --with-deps で入れるジョブが、apt の .deb を取り置いていない（incidents/2026-11-26-last-tell-qa-apt-slow.md）
//   - apt の取り置きを dpkg -i で入れるのに --auto-deconfigure が無い（incidents/2026-11-27-qa-apt-keep-breaks-order.md）
//   - scripts/setup.sh にひな形の <> が残っている（埋め忘れ）
//   - scripts/setup.sh の「ひな形の版」が template/scripts/setup.sh より古い（ひな形を直しても写しに届かない。incidents/2026-11-03-setup-false-ready.md）
//   - scripts/setup.sh が渡す CHROMIUM_PATH を、検査のスクリプト（qa/・tools/ など）が読んでいない
//   - 依存の置き場（package.json・requirements.txt・pyproject.toml）を Dependabot が見ていない
//   - 自動マージ（automerge.yml）の dispatch に書いたワークフローが無い・workflow_dispatch を持たない（incidents/2026-12-01-automerge-dispatch-target.md）
//   - 公開リポジトリの既定のブランチに、削除と force push を止めるルールが無い（API で読むときだけ。incidents/2026-11-04-new-repos-no-ruleset.md）・ゲームの必須チェックに QA と Secret scan が無い
//   - 感想の Issue フォーム（.github/ISSUE_TEMPLATE/feedback.yml）の name がひな形とちがう・形が GitHub の決まりに合わない（incidents/2026-11-05-feedback-form-not-shown.md）
//   - 公開の見張り（post-deploy・site-watch）があるのに GitHub Pages が有効でない（API で読むときだけ。incidents/2026-11-04-pages-never-enabled.md）
//   - 記録を localStorage に置く PWA のゲームに、引き継ぎコード（transfer.js）が無い・版が template/transfer.js より古い・sw.js が保存していない（routines/game-dev.md「引き継ぎコード」）
//   - ゲームの qa/run.mjs の例外を待つ検査（try { make("0:y40|…") }）に、問題 id を文字で書いている（incidents/2026-11-07-qa-copied-question-id.md）
//   - ゲーム（index.html と sw.js がある）に、見やすさの設定（template/a11y/a11y.html）と検査（template/qa/a11y.mjs）が無い・ひな形とちがう・qa/run.mjs が回していない（routines/game-dev.md「だれでも遊べるように」）
//   - ゲーム（index.html と sw.js がある）に、遊ぶ量を縛るチケット🎫や「○○すると開く」のモードの鍵がある（routines/game-dev.md「好きなだけ遊べるように」。satou さん 2026-11-06）
//   - 公開リポジトリなのに repos.txt に無い（一覧の足し忘れ。API で読むときだけ。incidents/2026-11-07-repo-list-conflicts.md）
//   - ゲームの sw.js が、入れるとき（install）に HTTP の保存を通して SHELL を取る（cache: 'reload' が無い。古い画面が新しい版に入る。routines/game-dev.md「PWA」）
//   - ゲームの index.html の保存の共通部品（<!-- store:begin -->〜end）がひな形（template/store/store.js）とちがう・
//     保存に失敗したときの写し（mem）を自分の load() で合わせていて、共通部品に切り替えていない（incidents/2026-11-17-endless-revive-after-save-failure.md）
//   - ゲームの sw.js・qa/sw-check.mjs がひな形（template/sw.js の game:begin〜game:end の外）とちがう（scripts/sync-template.mjs で写す）
//   - とことんの「ここで降りる」が正解の直後に効かない形がある・manifest がふつうのアイコンを maskable にも使い回す
//   - ゲームの save が、localStorage に書けなかったときに黙っている（開き直すと記録が消える。incidents/2026-11-07-save-failure-silent.md）
//   - ゲームのヒント2（cutOf）が、まちがいの数で消す数を変える（しぼったあとにまちがいを選ぶと、消した選び肢が戻る。incidents/2026-11-07-hint-cut-comes-back.md）
//   - 星の表示（class="stars"）に role="img" が無い・取れなかった星も ★（読まれない・色だけで分ける）
//   - 2段目（data.js の GROUPS・gwhy）があるゲームの qa/run.mjs に、場面に2段目の答えが入っていない検査が無い（incidents/2026-12-25-game-stage2-answer-in-scene.md）
//   - ゲームの qa/run.mjs が URL を文字のまま includes・indexOf で探している（CodeQL が赤になる。incidents/2026-11-11-codeql-url-includes-in-qa.md）
//   - ゲームの index.html に、手で写した小さな関数の古い形（buzz が動きを減らすでも震える・esc が " を変えない・num が配列を数にする・toast が読み上げに届かない）が残っている（共通部品 game-core に切り替える。incidents/2026-11-21-hand-copied-helpers-drift.md）
//   - ゲームの qa/run.mjs の回数で区切るくり返しが、相手（AI）の番を待つ回まで数えている（遅い CI で回数が尽きて落ちる。incidents/2026-11-11-qa-loop-counts-waits.md）
// きっかけ: 2026-10-22 新しい部品（ui-check など）を作るたびに、全リポジトリへ配り忘れが出る（「手順の抜け」の繰り返し）。
import { readFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { makeApi, pool, nextLink, reportUsage, OverBudget } from './gh-api.mjs';
import { makeSw, KIROKU, kirokuBlock } from './sync-template.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formProblems } from './check-issue-forms.mjs';
import { readRepos, repoNames } from './repos.mjs';
import { repoOf } from './game-wip.mjs';
import { cutMoves, starsBare, leftFixed, urlIncludes, depthGaps, waitCounted, playerBugs, coreCopies, heightRaw, clockUnpinned, shiftUnpinned, todayOnly, calMonth, copyWordHits, tallyBeforeChecks, stage2LeakUnchecked } from './game-patterns.mjs';
import { bareUrls, linkFiles, checkedMd } from './link-text.mjs';

const OWNER = process.env.OWNER || 'satou-aaaaa';
// 見るリポジトリは repos.txt の game・app（shared-workflows 自身は部品の置き場なので見ない）
const REPOS = (process.env.REPOS || repoNames().join(' '))
  .split(/\s+/).filter((r) => r && r !== 'shared-workflows');
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
const here = dirname(fileURLToPath(import.meta.url));

const FILES = ['AGENTS.md', 'CLAUDE.md', 'scripts/setup.sh', '.claude/settings.json', '.coderabbit.yaml'];
const SECTIONS = ['## push する前の確認', '## 共通のきまり'];
const QA_MIN = 20;
const CALLS = ['ci-failure-issue', 'secret-scan', 'branch-cleanup', 'labels', 'setup-check'];
// main で動いても、落ちたときに Issue を立てなくてよいもの（ci-failure-issue.yml の workflows: に無くてよい）
const UNWATCHED = ['CI failure issue', 'Scorecard', 'Weekly summary'];

// 部品の一覧（このリポジトリの .github/workflows で workflow_call を持つもの）
const wfDir = join(here, '..', '.github', 'workflows');
const reusable = new Set(existsSync(wfDir)
  ? readdirSync(wfDir).filter((f) => /\.ya?ml$/.test(f) && /^\s*workflow_call:/m.test(readFileSync(join(wfDir, f), 'utf8'))).map((f) => f.replace(/\.ya?ml$/, ''))
  : []);

// 準備スクリプトのひな形の版（写しの「ひな形の版: N」と比べる）
const setupVer = (text) => Number((text.match(/ひな形の版:\s*(\d+)/) || [])[1] || 1);
const SETUP_VER = setupVer(readFileSync(join(here, '..', 'template', 'scripts', 'setup.sh'), 'utf8'));

// 引き継ぎコードのひな形の版（写しの「引き継ぎの版: N」と比べる）
const hkVer = (text) => Number((text.match(/引き継ぎの版:\s*(\d+)/) || [])[1] || 0);
const HK_VER = hkVer(readFileSync(join(here, '..', 'template', 'transfer.js'), 'utf8'));

// 感想フォームのひな形の name（写しの name がこれとちがえば知らせる）
const FEEDBACK_NAME = formProblems(readFileSync(join(here, '..', 'template', '.github', 'ISSUE_TEMPLATE', 'feedback.yml'), 'utf8')).name;

// 見やすさの設定と検査のひな形（ゲームの写しがこれと同じか比べる）
const A11Y_BLOCK = (t) => (t.match(/<!-- a11y:begin[\s\S]*?<!-- a11y:end -->/) || [''])[0];
const A11Y_HTML = A11Y_BLOCK(readFileSync(join(here, '..', 'template', 'a11y', 'a11y.html'), 'utf8'));
const A11Y_QA = readFileSync(join(here, '..', 'template', 'qa', 'a11y.mjs'), 'utf8');
import { STORE, storeBlock, migrateCore } from './sync-template.mjs';
const STORE_HTML = storeBlock();
// 共通部品の文（ゲームの QA の「写し元」検査がこれにかからないか見る。qa:copy-words）
const CORE_TEXTS = { core: readFileSync(join(here, '..', 'template', 'core', 'core.js'), 'utf8'), store: readFileSync(join(here, '..', 'template', 'store', 'store.js'), 'utf8'), 足す行: migrateCore('<head></head><script>\nconst FEEDBACK = "x";\n</script>') };
const SW_QA = readFileSync(join(here, '..', 'template', 'qa', 'sw-check.mjs'), 'utf8');

const allowPath = join(here, 'drift-allow.json');
const allow = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, 'utf8')) : {};
for (const [repo, list] of Object.entries(allow)) {
  for (const a of list) if (!a.id || !a.reason) { console.error(`::error::drift-allow.json の ${repo} に id か reason の無い行がある（理由の無い許しは置かない）`); process.exit(2); }
}
const allowed = (repo, id) => (allow[repo] || []).some((a) => a.id === id);

// 読み方は gh-api.mjs にそろえる（1回の時間の上限・同時に読む数・予算。incidents/2026-11-09-weekly-jobs-timeout.md）
const getApi = makeApi(token);
const api = (path, raw = false) => getApi(path, { raw, nullOn404: true });
// DRIFT_ONLY: 出す行をしぼる正規表現（毎日の Common check が「共通部品の抜け」だけを Issue にするため）。
// しぼって出さない行のために API を読まない（wants）。Common check で、出さないルールセット・Pages・ラベルの見回りに
// 1本3回ほど・258本で754回（予算800回の94%）使っていた（incidents/2026-12-01-common-check-api-budget.md）
const only = process.env.DRIFT_ONLY ? new RegExp(process.env.DRIFT_ONLY) : null;
const wants = (text, re = only) => !re || re.test(text);
// API で読む見回りが出す行の決まった所（wants で、出さないならその API を読まない）。言い方を変えたらここも合わせる
const API_LINES = {
  ruleset: 'main のルールセットに deletion が無い（routines/onboarding.md 手順5の2',
  checks: 'main の必須チェックに qa / qa が無い（shared-workflows の Actions「Add ruleset」',
  pages: 'GitHub Pages が有効になっていない（公開の見張りはあるのにページが 404',
  label: '.github/ISSUE_TEMPLATE/feedback.yml が付けるラベル「感想」がリポジトリに無い（Actions の Labels を Run workflow で動かす）',
};

// ワークフローの jobs: の下を、ジョブ（2字下げの名前）ごとに切り分ける
function qaJobs(text) {
  const body = text.split(/^jobs:\s*$/m)[1] || '';
  return body.split(/^(?= {2}[\w-]+:\s*$)/m).filter((c) => /^ {2}[\w-]+:/.test(c)).map((c) => ({ name: c.match(/^ {2}([\w-]+):/)[1], text: c }));
}

const LOCAL_ROOT = process.env.LOCAL_ROOT || '';
// CLONE_ROOT: ファイルの中身は浅い clone（git clone --depth 1）から読み、ルールセット・Pages などだけ API で読む。
// API で1ファイルずつ読むと1本25回ほど・88本で2,000回を超え、週次まとめが時間切れになり、GITHUB_TOKEN の
// 1時間1,000回（Rate limits for the REST API）も超えた（2026-11-09、incidents/2026-11-09-weekly-jobs-timeout.md）
const CLONE_ROOT = LOCAL_ROOT ? '' : process.env.CLONE_ROOT || '';
const sh = promisify(execFile);

const listed = (dir) => new Set(execFileSync('git', ['-C', dir, 'ls-files'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).split('\n').filter((p) => p && existsSync(join(dir, p))));

// 持ち主の全リポジトリ（名前 → 中身）。CLONE_ROOT のときは、1本ずつ repos/<name> を読む代わりにこれを使う
let ownerRepos = null; // 4本が同時に頼んでも1回だけ読むように、約束（Promise）を取っておく
function allOwnerRepos() {
  ownerRepos ??= (async () => {
    const map = new Map();
    let url = `users/${OWNER}/repos?type=owner&per_page=100`;
    for (let n = 0; url && n < 10; n++) {
      const { body, headers } = await getApi(url, { full: true });
      for (const x of body) map.set(x.name, x);
      url = nextLink(headers);
    }
    return map;
  })();
  return ownerRepos;
}

// リポジトリの中身の読み方（GitHub の API か、手元の clone か）をそろえる
async function source(r) {
  if (LOCAL_ROOT) {
    const dir = join(LOCAL_ROOT, r);
    if (!existsSync(join(dir, '.git'))) return null;
    // 追跡していても作業ツリーで消したものは「無い」と数える
    // 大きいリポジトリ（last-tell-godot は数万ファイル）は既定の 1MB を超えて ENOBUFS で落ちていた（2026-11-04）
    return { paths: listed(dir), read: async (p) => readFileSync(join(dir, p), 'utf8') };
  }
  if (CLONE_ROOT) {
    const repo = (await allOwnerRepos()).get(r);
    if (!repo || repo.archived) return repo ? { archived: true } : null;
    const dir = join(CLONE_ROOT, r);
    if (!existsSync(join(dir, '.git'))) {
      await sh('git', ['clone', '--quiet', '--depth', '1', '--no-tags', `https://github.com/${OWNER}/${r}.git`, dir], { timeout: 120000 });
    }
    return { repo, paths: listed(dir), read: async (p) => readFileSync(join(dir, p), 'utf8') };
  }
  const repo = await api(`repos/${OWNER}/${r}`);
  if (!repo || repo.archived) return repo ? { archived: true } : null;
  const tree = await api(`repos/${OWNER}/${r}/git/trees/${repo.default_branch}?recursive=1`);
  if (tree?.truncated) throw new Error('ファイルが多すぎて一覧が途中で切れた');
  return { repo, paths: new Set((tree?.tree || []).map((t) => t.path)), read: (p) => api(`repos/${OWNER}/${r}/contents/${p}`, true) };
}
if (CLONE_ROOT) mkdirSync(CLONE_ROOT, { recursive: true });

const lines = [];
const skipped = [];
// 4本ずつ並べて読む（gh-api.mjs の pool）。出す順は REPOS の順のまま
const results = await pool(REPOS, 4, async (r) => {
  const lines = [];
  const skipped = [];
  try {
    const src = await source(r);
    if (!src) { skipped.push(`${r}（見つからない）`); return { lines, skipped }; }
    if (src.archived) return { lines, skipped };
    const { paths } = src;
    const out = [];
    const flag = (id, text) => { if (!allowed(r, id)) out.push(text); };

    for (const f of FILES) if (!paths.has(f)) flag(`file:${f}`, `${f} が無い（template/ から写す）`);

    if (paths.has('AGENTS.md')) {
      const agents = await src.read('AGENTS.md');
      for (const s of SECTIONS) if (!agents.includes(s)) flag(`section:${s}`, `AGENTS.md に「${s.replace('## ', '')}」の節が無い`);
      if (!agents.includes('routines/pr.md')) flag('agents:pr', 'AGENTS.md が共通の手順（routines/pr.md）を指していない');
    }
    if (paths.has('CLAUDE.md')) {
      const claude = await src.read('CLAUDE.md');
      const imports = /^@AGENTS\.md\s*$/m.test(claude);
      if (!imports && !/AGENTS\.md/.test(claude)) flag('claude:import', 'CLAUDE.md が AGENTS.md を指していない（template/CLAUDE.md の形に）');
      // 4KB を超える AGENTS.md を @ で取り込むと、全リポジトリを入れたクラウドの会話で毎回全文が読まれる（2026-11-07 トークン節約。routines/game-dev.md「トークンを節約する」）
      if (imports && paths.has('AGENTS.md') && Buffer.byteLength(await src.read('AGENTS.md')) > 4096) flag('claude:big-import', 'CLAUDE.md が 4KB を超える AGENTS.md を @ で取り込んでいる（毎回の会話で全文が読まれる。template/CLAUDE.md の1行に替える）');
      if (Buffer.byteLength(claude) > 1024) flag('claude:long', 'CLAUDE.md が 1KB を超えている（決まりは AGENTS.md に書く）');
    }

    if (paths.has('scripts/setup.sh')) {
      const setup = await src.read('scripts/setup.sh');
      const v = setupVer(setup);
      // ひな形の「<…>」を埋め忘れると、bash が構文エラーで止まる（2026-11-07 haku-uchi #1 の Setup check。drift-check は通っていた）
      // 引用つき（next="<…>"）も見る：構文エラーにはならず、終わりの案内に <…> がそのまま出ていた（2026-11-07 haku-uchi のひな形の写し直し）
      const hole = setup.split('\n').find((l) => !/^\s*#/.test(l) && (/=["']?<[^>\n]*>/.test(l) || /<[^<>\n]*[ぁ-んァ-ヶ一-龠][^<>\n]*>/.test(l)));
      if (hole) flag('setup:placeholder', `scripts/setup.sh にひな形の <> が残っている「${hole.trim().slice(0, 40)}」（埋めないと構文エラーで止まる）`);
      // 要らない節の消し忘れ：無いファイルを読む節が残ると、準備が途中で止まる（2026-11-07 haku-uchi。Python の節が requirements.txt を探して落ちた）
      for (const f of ['requirements.txt', '.python-version', '.nvmrc']) {
        const used = setup.split('\n').some((l) => !/^\s*#/.test(l) && l.includes(f));
        // 版6 の Python の節は if [ -f requirements.txt ] で守られ、ファイルが無ければ動かないので数えない（2026-11-07 標識よみ）
        const guarded = f !== '.nvmrc' && /^\s*if \[ -f requirements\.txt \]; then/m.test(setup);
        if (used && !guarded && !paths.has(f)) flag('setup:unused-section', `scripts/setup.sh が ${f} を読むが、リポジトリに無い（ひな形の要らない節を消す）`);
      }
      if (v < SETUP_VER) flag('setup:version', `scripts/setup.sh がひな形の版 ${v}（今は ${SETUP_VER}。template/scripts/setup.sh の版の行の下にある変わったところを写し、版の行も上げる）`);
      // 準備が渡すブラウザの場所（CHROMIUM_PATH）を、検査が読んでいるか。読んでいないと「✓ 準備できた」のあと検査がブラウザを見つけられない
      // （2026-11-04 dungeon-boardgame の qa/run.mjs は PW_CHROMIUM しか読んでいなかった。incidents/2026-11-04-setup-nvm-silent-stop.md）
      if (/session_env "CHROMIUM_PATH=/.test(setup)) {
        const cand = [...paths].filter((q) => /^(qa|tools|tests?|e2e|scripts)\/(?:[^/]+\/)?[^/]+\.[cm]?js$/.test(q) && !q.includes('node_modules')).slice(0, 60);
        let launches = false; let reads = false;
        for (const q of cand) {
          const t = await src.read(q);
          if (/chromium\.launch|chromium\.executablePath|CHROME_PATH/.test(t)) launches = true;
          if (t.includes('CHROMIUM_PATH')) { reads = true; break; }
        }
        if (launches && !reads) flag('setup:chromium-path', 'scripts/setup.sh は CHROMIUM_PATH を渡すが、検査（qa/ など）が CHROMIUM_PATH を読んでいない（chromium.launch の executablePath に process.env.CHROMIUM_PATH を足す）');
      }
    }

    // 依存の置き場（package.json・requirements.txt・pyproject.toml）を Dependabot が見ているか
    // （2026-11-04 tenbin の package.json の Playwright を見ておらず、古いまま残っていた。tenbin #64）
    {
      const eco = { 'package.json': 'npm', 'requirements.txt': 'pip', 'pyproject.toml': 'pip' };
      const manifests = [...paths].filter((q) => eco[q.split('/').pop()] && !/(^|\/)(node_modules|fixtures?|examples?|vendor)\//.test(q));
      if (manifests.length) {
        const dep = paths.has('.github/dependabot.yml') ? await src.read('.github/dependabot.yml') : '';
        // package-ecosystem ごとに directory / directories を拾う（YAML を読む部品は使わない）
        const watched = new Set();
        for (const block of dep.split(/^\s*-\s*package-ecosystem:/m).slice(1)) {
          const e = (block.match(/^\s*["']?([\w-]+)/) || [])[1];
          const dirs = [...block.matchAll(/^\s*(?:directory:\s*|-\s*)["']?(\/[^"'\s]*)["']?\s*$/gm)].map((m) => m[1].replace(/\/$/, '') || '/');
          for (const d of dirs) watched.add(`${e}:${d}`);
        }
        for (const q of manifests) {
          const d = '/' + q.split('/').slice(0, -1).join('/');
          const e = eco[q.split('/').pop()];
          const dir = d === '/' ? '/' : d;
          if (!watched.has(`${e}:${dir}`)) flag(`dependabot:${q}`, `${q} の依存を Dependabot が見ていない（.github/dependabot.yml に package-ecosystem: "${e}"・directory: "${dir}" を足す）`);
        }
      }
    }

    // 自動マージ：require_checks に scan / scan があるのに、Secret scan が後に終わったときに判定し直さない。
    // QA が先に終わると scan 待ちで止まり、すべて ✅ でもマージされないまま残る（2026-11-11 ひな形の automerge.yml がこの形で、
    // yarikuri-shotengai #1 で CodeRabbit が指摘。incidents/2026-11-11-automerge-secret-scan-trigger.md）
    if (paths.has('.github/workflows/automerge.yml')) {
      const am = await src.read('.github/workflows/automerge.yml');
      const on = (am.match(/^\s*workflows:\s*\[([^\]]*)\]/m) || [, ''])[1].split(',').map((x) => x.trim().replace(/^["']|["']$/g, ''));
      if (/^\s*scan \/ scan\s*$/m.test(am) && !on.includes('Secret scan')) flag('automerge:scan', '.github/workflows/automerge.yml の require_checks に scan / scan があるのに、on.workflow_run.workflows に Secret scan が無い（Secret scan が後に終わるとマージされない。workflows に Secret scan を足す）');
      // 自動マージは GITHUB_TOKEN でマージするので main の push で Secret scan が動かない。dispatch に無いと、main の Secret scan の失敗の Issue が古いまま残る
      // （2026-11-17 hatsuden-kurabe #1 の CodeRabbit。incidents/2026-11-17-template-review-gaps-again.md）
      const disp = (am.match(/^\s*dispatch:\s*(.*)$/m) || [, ''])[1];
      if (on.includes('Secret scan') && paths.has('.github/workflows/secret-scan.yml') && /recheck_main:\s*false/.test(am) && !/\bsecret-scan\.yml\b/.test(disp)) flag('automerge:scan-dispatch', '.github/workflows/automerge.yml の dispatch に secret-scan.yml が無い（自動マージのあと main で Secret scan が動かず、失敗の Issue が閉じない。template/.github/workflows/automerge.yml を写す）');
      // dispatch に書いたワークフローが無い・workflow_dispatch を持たないと、マージのあとで起こせず Auto merge が赤になる
      // （2026-12-01 rekishi-narabe #31。ひな形の secret-scan.yml に足した workflow_dispatch が古い写しに無かった。
      // incidents/2026-12-01-automerge-dispatch-target.md）
      for (const wf of disp.replace(/#.*/, '').replace(/["']/g, '').split(/\s+/).filter((x) => /\.ya?ml$/.test(x))) {
        const q = `.github/workflows/${wf}`;
        if (!paths.has(q)) flag(`automerge:dispatch-missing:${wf}`, `.github/workflows/automerge.yml の dispatch に ${wf} があるのに、そのワークフローが無い（マージのあと起こせず Auto merge が赤になる。dispatch から ${wf} を消す）`);
        else if (!/^\s*workflow_dispatch:/m.test(await src.read(q))) flag(`automerge:dispatch-trigger:${wf}`, `${q} に workflow_dispatch が無いのに、automerge.yml の dispatch で起こしている（マージのあと Auto merge が赤になる。template/.github/workflows/${wf} を見て on: に workflow_dispatch: を足す）`);
      }
      // Secret scan を入れたのに require_checks に scan / scan が無いと、QA だけ ✅ で scan の前にマージされる。
      // ゲームの問題の表（data.js）を変える PR は CodeRabbit を読んでから手でマージする（hold_paths）。ひな形から始めた新作で両方抜けた
      // （2026-11-17 gairai-miwake #1 の CodeRabbit。incidents/2026-11-17-new-game-automerge-gaps.md）
      if (paths.has('.github/workflows/secret-scan.yml') && !/^\s*scan \/ scan\s*$/m.test(am)) flag('automerge:scan-required', '.github/workflows/automerge.yml の require_checks に scan / scan が無い（Secret scan の前にマージされる。require_checks に scan / scan を足す）');
      if (paths.has('data.js') && paths.has('sw.js') && !/hold_paths:[^\n]*data\\\.js/.test(am)) flag('automerge:hold-data', '.github/workflows/automerge.yml の hold_paths に data.js が無い（問題の表を変える PR が CodeRabbit を待たずにマージされる。hold_paths に data\\.js を足す）');
    }

    // main の守り（削除と force push の禁止）。設定画面でしか入れられず、Chrome が無い日の受け入れで抜けたまま気づかれなかった
    // （2026-11-04 公開ゲーム14本で0件。incidents/2026-11-04-new-repos-no-ruleset.md）。無料プランの非公開リポジトリは入れられないので見ない
    if (src.repo && !src.repo.private && (wants(API_LINES.ruleset) || wants(API_LINES.checks))) {
      const rules = await api(`repos/${OWNER}/${r}/rules/branches/${encodeURIComponent(src.repo.default_branch)}`);
      const types = new Set((Array.isArray(rules) ? rules : []).map((x) => x.type));
      const miss = ['deletion', 'non_fast_forward'].filter((t) => !types.has(t));
      if (miss.length) flag('ruleset', `${src.repo.default_branch} のルールセットに ${miss.join('・')} が無い（routines/onboarding.md 手順5の2。…/settings/rules → New branch ruleset →「Restrict deletions」「Block force pushes」）`);
      // ゲーム（QA と Secret scan がある）は、両方を必須チェックにする。無いと Dependabot の自動マージ（--auto）が検査の前にマージする
      // （2026-11-07 CodeRabbit が bousai-handan #1 で指摘。incidents/2026-11-07-game-template-review-gaps.md）
      if (paths.has('.github/workflows/qa.yml') && paths.has('.github/workflows/secret-scan.yml') && paths.has('sw.js')) {
        const need = (Array.isArray(rules) ? rules : []).filter((x) => x.type === 'required_status_checks').flatMap((x) => (x.parameters?.required_status_checks || []).map((c) => c.context));
        const lack = ['qa / qa', 'scan / scan'].filter((c) => !need.includes(c));
        if (lack.length) flag('ruleset:checks', `${src.repo.default_branch} の必須チェックに ${lack.join('・')} が無い（shared-workflows の Actions「Add ruleset」を name=${r} で起こす。routines/onboarding.md 手順5）`);
      }
    }

    // 公開の見張り（post-deploy・site-watch）を入れているのに Pages が切れている。site-watch は前は「切れているので何もしない」で緑だった
    // （2026-11-04 mannaka-kanji・kippu-10・bento-zume が 404 のまま X で紹介された。incidents/2026-11-04-pages-never-enabled.md）
    if (src.repo && wants(API_LINES.pages) && (paths.has('.github/workflows/post-deploy.yml') || paths.has('.github/workflows/site-watch.yml'))) {
      const pages = await api(`repos/${OWNER}/${r}/pages`);
      if (!pages) flag('pages', 'GitHub Pages が有効になっていない（公開の見張りはあるのにページが 404。routines/onboarding.md 手順5の1：…/settings/pages → Deploy from a branch → main / (root)）');
    }

    // 感想フォーム：name が「感想」（2字）だと GitHub がフォームを出さず白紙の Issue になった（2026-11-05 ゲーム8本。incidents/2026-11-05-feedback-form-not-shown.md）
    for (const p of [...paths].filter((q) => /^\.github\/ISSUE_TEMPLATE\/[^/]+\.ya?ml$/.test(q) && !/\/config\.ya?ml$/.test(q))) {
      const text = await src.read(p);
      const { name, problems } = formProblems(text);
      for (const pr of problems) flag(`form:${p}`, `${p}: ${pr}`);
      // フォームの labels にあるラベルがリポジトリに無いと、付かないまま Issue になる（週1の読み手がラベルで探せない）。
      // 2026-11-05 kabu-news・wagamama-burger は labels.yml が「感想」を足す前に動いたきりで、月1の見回りまで無かった
      if (src.repo && wants(API_LINES.label)) {
        const want = ((text.match(/^labels:\s*\[(.*)\]/m) || [])[1] || '').split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
        for (const l of want) if (!(await api(`repos/${OWNER}/${r}/labels/${encodeURIComponent(l)}`))) flag(`label:${l}`, `${p} が付けるラベル「${l}」がリポジトリに無い（Actions の Labels を Run workflow で動かす）`);
      }
      if (p.endsWith('/feedback.yml') && name && name !== FEEDBACK_NAME) flag('form:feedback-name', `${p} の name が「${name}」（ひな形は「${FEEDBACK_NAME}」。template/.github/ISSUE_TEMPLATE/feedback.yml を写す）`);
    }

    // 見やすさ：色覚・ディスレクシアなどの人も遊べるよう、どのゲームにも同じ設定と検査を入れる（satou さん 2026-11-05）
    if (paths.has('index.html') && paths.has('sw.js')) {
      const page = await src.read('index.html');
      const mine = A11Y_BLOCK(page);
      if (!mine) flag('a11y:block', 'index.html に見やすさの設定が無い（template/a11y/a11y.html を </head> の前に写し、開くボタンに data-a11y-open。routines/game-dev.md「だれでも遊べるように」）');
      else if (mine !== A11Y_HTML) flag('a11y:block', 'index.html の見やすさの設定がひな形とちがう（template/a11y/a11y.html をもう一度写す。写しを直さない）');
      if (!paths.has('qa/a11y.mjs')) flag('a11y:qa', 'qa/a11y.mjs が無い（template/qa/a11y.mjs を写し、qa/run.mjs から回す）');
      else {
        if ((await src.read('qa/a11y.mjs')) !== A11Y_QA) flag('a11y:qa', 'qa/a11y.mjs がひな形とちがう（template/qa/a11y.mjs をもう一度写す。ゲームごとの許しは qa/a11y.json に理由つきで）');
        if (paths.has('qa/run.mjs') && !(await src.read('qa/run.mjs')).includes('a11y.mjs')) flag('a11y:run', 'qa/run.mjs が qa/a11y.mjs を回していない（CI の QA で見やすさが見られない）');
      }
      // 保存の読み直し：2つの写しを合わせる決まりは共通部品だけに置く（直すときに1か所で済むように。2026-11-17 satou さん）
      const store = (page.match(STORE) || [''])[0];
      if (store && store !== STORE_HTML) flag('store:block', 'index.html の保存の共通部品がひな形とちがう（node scripts/sync-template.mjs で写す。写しを直さない）');
      else if (!store && /JSON\.parse\(mem\)/.test(page)) flag('store:load', 'load() が保存の写しを自分で合わせている（共通部品 template/store/store.js に切り替える。routines/game-dev.md「保存の読み直し」）');
      // 成績・お知らせ・長く遊んだら知らせる（共通部品 kiroku。2026-11-26 satou さん）
      const kiroku = (page.match(KIROKU) || [''])[0];
      if (!kiroku && /<!-- core:begin/.test(page)) flag('kiroku:block', 'index.html に成績・お知らせの共通部品が無い（node scripts/sync-template.mjs で写す。routines/game-dev.md「成績・お知らせ・長く遊んだら知らせる」）');
      else if (kiroku && kiroku !== kirokuBlock()) flag('kiroku:block', 'index.html の成績・お知らせの共通部品がひな形とちがう（node scripts/sync-template.mjs で写す。写しを直さない）');
      if (/\nfunction fsSet\(v\) \{ try \{ localStorage\.setItem\(FSKEY/.test(page)) flag('a11y:fs', '文字の大きさをゲームだけで持っている（見やすさの設定の共通の文字の大きさへ。node scripts/sync-template.mjs の migrateFs）');
      if (/<!-- a11y:begin/.test(page) && /<div class="fsrow"/.test(page)) flag('a11y:fsrow', 'ホームに文字の大きさの2つ目の入口（「文字 あ あ あ」）がある。文字の大きさはフッターの「見やすさ」だけで選ぶ（node scripts/sync-template.mjs の dropFsRow で消える。routines/ui-rules.md U2。incidents/2026-11-29-home-max-duplicate-font-size.md）');
      if (paths.has('store/store.js')) flag('store:file', 'store/store.js をファイルで置いている（部品は index.html の store:begin〜end にだけ写す。ファイルは消す。incidents/2026-11-17-new-game-store-file.md）');
    }

    // QA の「この問題は作れない」検査に、問題 id を文字で書かない。別のゲームから写した id がそのゲームに無いと、
    // 「無い問題」で例外が出て、確かめたいこと（難しさの照合など）を見ないまま通る（2026-11-07 shukujitsu-yurai #1。incidents/2026-11-07-qa-copied-question-id.md）
    if (paths.has('qa/run.mjs')) {
      const qa = await src.read('qa/run.mjs');
      const lit = qa.match(/try\s*\{[^}]*\bmake\(\s*["'][0-9]:[a-z]+[0-9]+/);
      const wc = waitCounted(qa);
      if (wc.length) flag('qa:wait-count', `qa/run.mjs の ${wc.join('・')} 行目のくり返しが、待つだけの回（{ await p.waitForTimeout(…); continue; }）まで回数に数えている（遅い CI では回数が尽きて落ちる。待つ回は数えず、Date.now() で時間を区切る。incidents/2026-11-11-qa-loop-counts-waits.md）`);
      if (urlIncludes(qa)) flag('qa:url-includes', 'qa/run.mjs が URL を文字のまま includes・indexOf で探している（CodeQL が high の警告にして PR が赤のまま止まる。出典の定義を正規表現で見る。routines/game-dev.md の QA の行。incidents/2026-11-11-codeql-url-includes-in-qa.md）');
      if (heightRaw(qa)) flag('qa:height-raw', 'qa/run.mjs が押せる所の高さを丸めずに 44 とくらべている（出てくる動きの途中で 43.98… と測れ、ときどきだけ落ちる。Math.round(…height) < 44 にする。node scripts/sync-template.mjs が書きかえる。incidents/2026-11-17-qa-44px-subpixel.md）');
      if (clockUnpinned(qa)) flag('qa:clock-unpinned', 'qa/run.mjs が時計を止めていない（23:59 に始まって途中で0時をまたぐと、始めに覚えた TODAY とページの今日が1日ずれ、今日の5問・復習の期限・カレンダーの検査が落ちる。node scripts/sync-template.mjs が、どの context も TODAY の昼に止める。incidents/2026-12-23-qa-midnight-pin.md）');
      if (shiftUnpinned(qa)) flag('qa:shift-unpinned', 'qa/run.mjs が「今日」をずらす QA の時計を止めていない（0時をまたぐと、始めに覚えた TODAY とページの今日が1日ずれて、カレンダー・「続けて」の検査が落ちる。node scripts/sync-template.mjs が shift を時計の固定に書きかえる。incidents/2026-12-23-qa-midnight-pin.md）');
      if (paths.has('data.js') && stage2LeakUnchecked(await src.read('data.js'), qa)) flag('qa:stage2-leak', 'qa/run.mjs に「場面の文に、2段目の答えの言葉が入っていない」検査が無い（2段目の答えが1段目の場面にそのまま入ると、読めば2段目が分かる。2026-12-25 keihanzai-dore。検査の名前に「場面の文に、2段目の答え」を入れる。見本：keihanzai-dore の qa/run.mjs。incidents/2026-12-25-game-stage2-answer-in-scene.md）');
      const cw = copyWordHits(qa, CORE_TEXTS);
      if (cw.length) flag('qa:copy-words', `qa/run.mjs の「写し元の言葉が残っていない」検査が共通部品の文にかかる（${cw.map(([k, w]) => `${k}「${w}」`).join('・')}。共通部品を写す PR が QA で止まる。共通部品の言葉を変えるか、検査を「写し元」だけに絞る。incidents/2026-11-22-core-text-tripped-game-qa.md）`);
      const tb = tallyBeforeChecks(qa);
      if (tb.length) flag('qa:tally-before-checks', `qa/run.mjs の ${tb.join('・')} 行目の検査が、失敗の集計（const ng = results.filter…）より後ろにある（後ろの検査が ❌ でも「すべて通過」・終了コード0になる。集計を検査の後ろ・レポートを作る行の直前へ移す。incidents/2026-12-25-qa-check-after-tally.md）`);
      const cm = calMonth(qa);
      if (cm.length) flag('qa:cal-month', `qa/run.mjs の ${cm.join('・')} 行目が、時計を進めたあとカレンダーの日を探すのに前の月を開いていない（月末の数日だけ、取りこぼした日が前の月になって落ちる。日の月と今日の月をくらべ、ちがえば #prev（#pm）を押してから探す。incidents/2026-11-28-qa-cal-month-end.md）`);
      if (todayOnly(qa)) flag('qa:today-only', 'qa/run.mjs が時計を今日に止めるのに、日付を変える口（QA_DATE か QA_SHIFT_DAYS）が無い（今日の問題でだけ落ちた QA を、翌日に手元で再現できない。routines/game-dev-detail.md の QA の行。incidents/2026-11-18-qa-passes-only-some-days.md）');
      if (lit) flag('qa:literal-id', `qa/run.mjs の例外を待つ検査に、問題 id を文字で書いている「${lit[0].slice(-24)}」（G.POOL などデータから選ぶ。routines/game-dev.md の QA の行）`);
    }

    let pageCache = null; // 同じ index.html を何度も取りに行かない（API の読み込みが途中で失敗しても、それまでのずれを出せるように）
    // 好きなだけ遊べるように：寄付で成り立たせるゲームなので、遊ぶ量を縛る仕組み・課金ゲームのような解放を入れない（satou さん 2026-11-06「チケット制はいれる必要ありますか？好きなだけ遊んでほしいです」）
    // 実績の 🔒（まだ取っていない印）は鍵ではないので見ない。「○○すると開く」のようにモードを閉じる文だけを見る
    if (paths.has('index.html') && paths.has('sw.js')) {
      const page = await src.read('index.html');
      for (const [id, msg] of playerBugs(page)) if (id.startsWith('free:')) flag(id, msg); // コメントの中の「押すと開く」は見ない
      // 「巻を1回読むと開く」「🔒 上級の5本は、今日の5本のあとで」のような文（「設定を開く」「アプリで開く」は鍵ではない。CSS のコメントは見ない）
      pageCache = page;
    }

    // 遊び方の「見た」は「わかった」を押したらすぐ残し、dialog の cancel（Esc のその場）と close でも残す（ボタンだけだと Esc で閉じた人に毎回出る。close だけだと知らせが遅れて届き、押した直後に読み直すとまた出る。2026-11-07 incidents/2026-11-07-howto-esc-not-saved.md）
    if (paths.has('index.html')) {
      const page = pageCache ?? await src.read('index.html');
      for (const [id, msg] of playerBugs(page)) if (id === 'howto:close') flag(id, msg);
      // はじめての人に長い「遊び方」の窓を開かない（練習の1問と吹き出し。2026-11-22 satou さん「すべて対応」）。sync-template の migrateFirstPlay が足す。形のちがうゲームは手で
      if (/if \(!s\.tut(?: && !\$\("howto"\)\.open)?\) openHow\(\)/.test(page) && !/function firstPlay\(/.test(page)) flag('first:howto', 'はじめて開くと遊び方の窓が出る（練習の1問と吹き出しにする。node scripts/sync-template.mjs で写すか、形がちがえば firstPlay を手で。incidents/2026-11-22-first-howto-left.md）');
      // スマホの「戻る」でゲームから出ない（Core.screens.mark・route。routines/ui-rules.md「ページの分け方」6。2026-11-23 satou さん「#で戻れるように全部直す」）。
      // sync-template の migrateBack が app.innerHTML で描くゲームに足す。形のちがうゲームは手で
      // SNS への共有・感想フォーム・OGP（2026-11-27 satou さん「全ゲームに SNS 共有」「共通化も」「質問・意見の問い合わせも全ゲームに」）。
      // sync-template の migrateShare・migrateOgp が足す。毎日の Common check にも出る（「が無い（template/ から写す）」の言い回し）
      {
        const own = page.replace(/<!-- core:begin[\s\S]*?<!-- core:end -->/, '');
        if (/<!-- core:begin/.test(page) && !/\bdata-share\b/.test(own)) flag('share:entry', 'SNS への共有の入口（data-share）が無い（template/ から写す。node scripts/sync-template.mjs の migrateShare。形がちがえば「引き継ぎ」の隣に <a href="#" data-share>共有</a> を手で）');
        if (!/\bdata-feedback\b|docs\.google\.com\/forms/.test(own)) flag('feedback:entry', '感想・質問のフォームの入口（data-feedback）が無い（template/ から写す。migrateShare が「引き継ぎ」の隣に足す）');
        if (!/<meta[^>]*property=["']og:image["']/.test(own) || !/<meta[^>]*name=["']twitter:card["']/.test(own)) flag('ogp:none', 'SNS で貼ったときの絵と題（OGP の og:image・twitter:card）が無い（template/ から写す。migrateOgp）');
        if (/\$\("toX"\)\.href\s*=/.test(own)) flag('share:hand', '結果のシェアを手で書いている（Core.share.wire(文) の1行にする。migrateShare は決まった形だけ替える）');
      }
      if (/<!-- core:begin/.test(page) && !/Core\.screens\.(route|go)\(|data-screen=/.test(page.replace(/<!-- core:begin[\s\S]*?<!-- core:end -->/, ''))) flag('back:route', '「戻る」でゲームから出てしまう（画面を描く関数に Core.screens.mark、起動時に Core.screens.route。node scripts/sync-template.mjs で写すか、形がちがえば手で。routines/ui-rules.md「ページの分け方」6）');
    }

    // ホームの題（h1.title）は、上の帯の h1{flex:1} を受け継ぐと、縦に並べた画面で余った高さを全部取って伸びる（820×1180 で 277〜450px のすき間。2026-11-07 incidents/2026-11-07-title-stretched.md）
    if (paths.has('index.html')) {
      const page = pageCache ?? await src.read('index.html');
      const css = page.replace(/\/\*[\s\S]*?\*\//g, '');
      const h1Grow = /(?:^|[\s};])h1\s*\{[^}]*\bflex\s*:\s*1/.test(css);
      const titleH1 = /<h1[^>]*class="[^"]*\btitle\b/.test(page);
      const t = css.match(/\.title\s*\{([^}]*)\}/);
      if (h1Grow && titleH1 && !(t && /\bflex\s*:\s*(?:none|0)/.test(t[1]))) flag('title:flex', 'index.html のホームの題（h1.title）が h1{flex:1} を受け継いで縦に伸びる（iPad の縦などで題の下に大きなすき間。.title に flex:none。routines/game-dev.md「共通の形」のホームの題）');
    }

    // 保存に失敗したら知らせる：容量いっぱい・保存を切ったブラウザでは、記録は開いているあいだだけ残り、開き直すと消える。
    // 黙っていると遊ぶ人は気づけない（2026-11-07 暑さ指数よみの PR のレビューで見つけ、同じ作りのゲーム14本を直した。incidents/2026-11-07-save-failure-silent.md）
    if (paths.has('index.html')) {
      const page = pageCache ?? await src.read('index.html');
      for (const [id, msg] of playerBugs(page)) if (['save:silent', 'hint:cut-moves', 'hint:left-fixed', 'stars:role', 'endless:stuck', 'endless:revive', 'toast:blocks', 'core:buzz', 'core:esc', 'core:num', 'core:toast'].includes(id)) flag(id, msg); // 見分けは scripts/game-patterns.mjs の playerBugs（ゲームの PR の QA も同じものを使う）
      { const c = coreCopies(page); if (c.length) flag('core:copy', `index.html が共通部品 game-core にある ${c.join('・')} を手で写して持っている（直しが届かず形が分かれる。Core.${c[0]} などに替える。scripts/sync-template.mjs の CORE_LINES で替えられなかった形）`); }
      // ヒント2：まちがいを除いてから消す数を決めると、しぼったあとにまちがいを選んだとき、消した選び肢が戻る（saibanin-shikumi #1 の CodeRabbit）
      // コメントを除き、複数行の定義も終わりまで見る（scripts/game-patterns.mjs。見分けの検査は scripts/check-game-patterns.mjs）
      // ヒント2のあとの「のこりは○つ」は、いま押せる選び肢の数を出す（決まった「2つ」だと、先に最後のまちがいを選んだとき、のこり1つでも2つと出る）
      // 星の表示：span に role="img" が無いと aria-label が読まれないことがあり、取れなかった星も ★ だと色だけで分ける（2026-11-07 食中毒よぼうの CodeRabbit）
    }

    // 引き継ぎコード：記録が端末の中だけにあるゲームは、機種変更で記録が消える（2026-11-05 satou さん「PWA 型のゲームでデータの引継ぎを」）。
    // 新しいゲームに入れ忘れないよう、PWA（sw.js と manifest）で AGENTS.md が localStorage に記録を置くと書いているリポジトリを見る
    // AGENTS.md に書いていなくても、index.html が localStorage を使っていれば見る
    if (paths.has('sw.js') && paths.has('manifest.webmanifest') && ((paths.has('AGENTS.md') && (await src.read('AGENTS.md')).includes('localStorage')) || (paths.has('index.html') && (await src.read('index.html')).includes('localStorage')))) {
      if (!paths.has('transfer.js')) flag('transfer', '引き継ぎコード（transfer.js）が無い（routines/game-dev.md「引き継ぎコード」：template/transfer.js と template/qa/transfer-check.mjs を写す）');
      else {
        const v = hkVer(await src.read('transfer.js'));
        if (v < HK_VER) flag('transfer:version', `transfer.js が引き継ぎの版 ${v}（今は ${HK_VER}。template/transfer.js をそのまま写す）`);
        // コメントの中の './transfer.js' では通さない（SHELL の配列の中の、生きている要素だけを見る）
        const sw = (await src.read('sw.js')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
        const shell = (sw.match(/SHELL\s*=\s*\[([\s\S]*?)\]/) || [, ''])[1];
        if (!/["']\.\/transfer\.js["']/.test(shell)) flag('transfer:sw', 'sw.js の SHELL に ./transfer.js が無い（電波が無いと引き継ぎが開かない）');
        // 版14から QR の部品は transfer-qr.js（箱を開いたときに読む）。無い・保存していないと QR が出ない
        if (v >= 14 && !paths.has('transfer-qr.js')) flag('transfer:qr', 'transfer-qr.js が無い（引き継ぎの QR が出ない。node scripts/sync-template.mjs <ゲーム> で写す）');
        else if (v >= 14 && !/["']\.\/transfer-qr\.js["']/.test(shell)) flag('transfer:qr-sw', 'sw.js の SHELL に ./transfer-qr.js が無い（電波が無いと引き継ぎの QR が出ない。sync-template が足す）');
        if (!paths.has('qa/transfer-check.mjs')) flag('transfer:qa', 'qa/transfer-check.mjs が無い（template/qa/transfer-check.mjs を写し、qa/run.mjs から checkTransfer を呼ぶ）');
        else if (!paths.has('qa/run.mjs') || !(await src.read('qa/run.mjs')).includes('checkTransfer')) flag('transfer:run', 'qa/run.mjs が checkTransfer を呼んでいない（引き継ぎの画面検査が走らない）');
      }
    }

    // 深さの部品（depth.js）を写したゲームは、ボタン・復習・引き継ぎ・保存・検査までつなぐ（routines/game-dev.md「1問を深くする」。新作は new-game.mjs で depth.js が写る）
    if (paths.has('depth.js')) {
      const files = { page: paths.has('index.html') ? await src.read('index.html') : '', sw: paths.has('sw.js') ? await src.read('sw.js') : '', run: paths.has('qa/run.mjs') ? await src.read('qa/run.mjs') : '' };
      for (const [id, msg] of depthGaps(files)) flag(id, msg);
      if (!paths.has('qa/depth-check.mjs')) flag('depth:run', 'qa/depth-check.mjs が無い（node scripts/sync-template.mjs <ゲームのフォルダ> で写す）');
    }

    // PWA の入れ直し：GitHub Pages は index.html を10分ほど HTTP に保存させるので、install で普通に取ると古い画面を新しい CACHE に入れてしまう（2026-11-06 CodeRabbit が間取り・部首で指摘）
    if (paths.has('index.html') && paths.has('sw.js')) {
      const sw = (await src.read('sw.js')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      if (/addAll\(/.test(sw) && !/cache:\s*["']reload["']/.test(sw)) flag('sw:reload', 'sw.js の install が SHELL を HTTP の保存から取る（addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))) にする）');
      // sw.js はひな形（template/sw.js）を写し、ゲームごとに書くのは game:begin〜game:end の間だけ（28本が28通りになっていた。incidents/2026-11-07-template-copies-drift.md）
      const raw = await src.read('sw.js');
      const next = makeSw(raw);
      if (next === null) flag('sw:template', 'sw.js に const CACHE と const SHELL が無い（template/sw.js を写し、game:begin〜game:end に書く）');
      else if (next !== raw) flag('sw:template', 'sw.js がひな形とちがう（node scripts/sync-template.mjs <ゲームのフォルダ> で写す。ゲームの所は game:begin〜game:end の間に書く）');
      if (!paths.has('qa/sw-check.mjs')) flag('sw:qa', 'qa/sw-check.mjs が無い（template/qa/sw-check.mjs を写し、qa/run.mjs から checkSwStall を呼ぶ）');
      else if ((await src.read('qa/sw-check.mjs')) !== SW_QA) flag('sw:qa', 'qa/sw-check.mjs がひな形とちがう（node scripts/sync-template.mjs で写す）');
      else if (!paths.has('qa/run.mjs') || !/checkSwStall\(/.test(await src.read('qa/run.mjs'))) flag('sw:run', 'qa/run.mjs が checkSwStall を呼んでいない（sw.js の検査が CI で走らない）');
      // とことんで正解した直後に「ここで降りる」が効かない形（2026-11-07 kyuyo-meisai #1 の CodeRabbit。同じ行が8本にあった）
      // playerBugs の endless:stuck で見る（上の「遊ぶ人が困る作り」）
      // ふつうのアイコンを maskable にも使い回すと、Android で丸く切られて絵の端が欠ける（2026-11-07 tani-kankaku #1 の CodeRabbit）
      if (paths.has('manifest.webmanifest')) {
        let icons = [];
        try { icons = JSON.parse(await src.read('manifest.webmanifest')).icons || []; } catch { /* 形の検査は QA */ }
        const anyUse = new Set(icons.filter((i) => !/maskable/.test(i.purpose || 'any') || /any/.test(i.purpose || 'any')).map((i) => i.src));
        if (icons.some((i) => /maskable/.test(i.purpose || '') && (/any/.test(i.purpose) || anyUse.has(i.src)))) flag('pwa:maskable', 'manifest.webmanifest がふつうのアイコンを maskable にも使っている（中央の半径40％に絵を収めた icon-maskable-512.png を作り、purpose: "maskable" で別に書く。tani-kankaku・wareki-yomi の形）');
      }
    }
    const called = new Set();
    const onMain = []; let watched = null; // main で動くワークフローの名前・ci-failure-issue が見張る名前
    for (const p of paths) {
      if (!/^\.github\/workflows\/[^/]+\.ya?ml$/.test(p)) continue;
      const text = await src.read(p);
      // コメントの行は数えない。値の引用符（' "）は外して読む
      const live = text.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
      const wfName = (live.match(/^name:\s*["']?(.+?)["']?\s*$/m) || [])[1];
      if (wfName && /^\s*(schedule|push):/m.test(live)) onMain.push(wfName);
      if (wfName === 'Auto merge') onMain.push(wfName); // workflow_run で main の上で動く（マージの失敗に気づくため見張る。2026-11-07 setsuden-kotsu #1 の CodeRabbit）
      const wl = live.match(/^\s*workflows:\s*\[(.*)\]/m);
      if (/shared-workflows\/\.github\/workflows\/ci-failure-issue\.ya?ml@/.test(live) && wl) watched = wl[1].split(',').map((x) => x.trim().replace(/^["']|["']$/g, ''));
      for (const m of live.matchAll(/^\s*(?:-\s*)?uses:\s*["']?satou-aaaaa\/shared-workflows\/\.github\/workflows\/([\w.-]+?)\.ya?ml@([^\s#"']+)["']?/gm)) {
        called.add(m[1]);
        if (m[2] !== 'main') flag(`ref:${m[1]}`, `${p} が ${m[1]} を @${m[2]} で呼んでいる（共通部品は @main）`);
        if (reusable.size && !reusable.has(m[1])) out.push(`${p} が、もう無い部品 ${m[1]} を呼んでいる（CI が止まる）`);
        // 見回り（schedule）が無いと、GITHUB_TOKEN で起こした実行（Pages・AI content など）の失敗に気づけない（carcassonne-research #83）
        if (m[1] === 'ci-failure-issue' && !/^\s*schedule:/m.test(live)) flag('ci-failure-issue:sweep', `${p} に見回りの schedule が無い（template/.github/workflows/ci-failure-issue.yml を写す）`);
        // 直した設定がマージされても main で動き直さないと、赤のまま残り Issue が開き直す（incidents/2026-11-05-link-check-not-rerun-on-main.md）
        // Link check が調べる .md に、すぐ後ろに全角の字が続く URL がある（lychee がそこまで URL と読んで 404 で落ちる。incidents/2026-11-08-link-check-wide-char-after-url.md）
        if (m[1] === 'link-check') {
          for (const f of checkedMd(linkFiles(live), paths)) {
            const hits = bareUrls(await src.read(f));
            if (hits.length) flag('link-check:bare-url', `${f} の ${hits.map((h) => h.line).join('・')} 行目の URL のすぐ後ろに全角の字がある（Link check が落ちる。<https://…> か [名前](https://…) で書く）`);
          }
        }
        if (m[1] === 'link-check' && !/^\s*push:/m.test(live)) flag('link-check:push', `${p} に main への push で動き直す設定が無い（template/.github/workflows/link-check.yml を写す）`);
        // 呼び出し側のひな形の版10（2026-11-07 shared-workflows #219 にためた CodeRabbit の指摘）
        // on: の push: の中身（次の2字下げのきっかけまで）
        const pushPart = (live.split(/^ {2}push:\s*$/m)[1] || '').split(/^ {2}\w[\w-]*:/m)[0];
        const pushPaths = (pushPart.split(/^\s*paths:\s*$/m)[1] || '').split(/^\s*[\w-]+:/m)[0];
        const onMainPush = /branches:\s*\[\s*["']?main["']?\s*\]/.test(pushPart) && !/paths-ignore:/.test(pushPart);
        if (m[1] === 'link-check' && /^ {2}push:/m.test(live) && !(onMainPush && /["']\*\.html["']/.test(pushPaths) && /README\.md/.test(pushPaths))) flag('link-check:paths', `${p} の push（main）の paths に "*.html" と README.md が無い（paths-ignore も使わない。リンクを直してマージしても main で動き直さない）`);
        if (m[1] === 'setup-check' && !(onMainPush && /scripts\/setup\.sh/.test(pushPaths))) flag('setup-check:push', `${p} に main への push（paths に scripts/setup.sh）が無い（直した setup.sh をマージしても、失敗の Issue が次の月まで閉じない。template/.github/workflows/setup-check.yml を写す）`);
        if (m[1] === 'ci-failure-issue' && !/^\s*contents:\s*read/m.test(live)) flag('ci-failure-issue:contents', `${p} の permissions に contents: read が無い（非公開にすると見回りが main を読めない）`);
        const group = (live.match(/^\s*group:\s*(.+)$/m) || [, ''])[1];
        if (m[1] === 'game-qa' && /cancel-in-progress/.test(live) && !/run_id/.test(group)) flag('qa:concurrency', `${p} の concurrency の group が main の実行も同じグループにまとめる（待っている main の QA が取り消される。template/.github/workflows/qa.yml の形に）`);
      }
      // Playwright を入れる段階（apt）が9分かかる日があり、10分の時間切れで QA が止まった（incidents/2026-11-05-qa-timeout-slow-install.md）
      // ジョブごとに見る（ファイル全体の最小だと、別のジョブの短い時間切れまで数えてしまう）。ジョブに書いていなければ GitHub の既定の360分
      // 2026-11-07 tenbin の check.yml（ファイル名が qa.yml でない）だけ10分のまま残り、main の Check が止まった（incidents/2026-11-07-tenbin-check-timeout.md）
      for (const job of qaJobs(live)) {
        if (!/playwright install/.test(job.text)) continue;
        const t = Number((job.text.match(/^ {4}timeout-minutes:\s*(\d+)/m) || [])[1] || 360);
        if (t < QA_MIN) flag('qa:timeout', `${p} の ${job.name} の timeout-minutes が ${t} 分（Playwright を入れるジョブは ${QA_MIN} 分以上。template/.github/workflows/qa.yml を写す）`);
        // 自前で apt の部品（--with-deps）を入れるジョブは、落とした .deb を取り置く（game-qa.yml の「apt の取り置き」と同じ形）。
        // 2026-11-11 に共通部品だけ直し、自前の QA を持つ last-tell は毎回落とし直したままで、11/26 置き場が遅く25分の時間切れになった（incidents/2026-11-26-last-tell-qa-apt-slow.md）
        // 取り置きを dpkg -i で入れるのに --auto-deconfigure が無いと、新しい -data が古い本体を Breaks で断り、半端な状態で apt まで止まる（incidents/2026-11-27-qa-apt-keep-breaks-order.md）
        if (/sudo\s+dpkg\s+-i\s/.test(job.text) && !/sudo\s+dpkg\s+-i\s[^\n]*--auto-deconfigure/.test(job.text)) flag('qa:apt-keep-order', `${p} の ${job.name} が取り置きの .deb を dpkg -i で入れるのに --auto-deconfigure が無い（部品の版が上がった日に QA が Playwright を入れる段で落ちる。game-qa.yml の形に）`);
        if (/playwright install[^\n]*--with-deps/.test(job.text) && !/actions\/cache\/(restore|save)@[\s\S]*qa-apt/.test(job.text)) flag('qa:apt-cache', `${p} の ${job.name} が Playwright の部品を毎回 apt で落とし直す（置き場が遅い日に時間切れになる。game-qa.yml の「apt の取り置き」3段を写す）`);
      }
    }
    for (const c of CALLS) if (!called.has(c)) flag(`call:${c}`, `共通部品 ${c} を呼んでいない（template/.github/workflows/${c}.yml を写す）`);
    // main で動くのに見張っていないワークフロー（2026-11-07 Setup check が抜けていて、月1の失敗で Issue が立たなかった。incidents/2026-11-07-game-template-review-gaps.md）
    if (watched) {
      const miss = onMain.filter((n) => !watched.includes(n) && !UNWATCHED.includes(n));
      if (miss.length) flag('ci-failure-issue:list', `ci-failure-issue.yml の workflows: に、main で動く ${miss.join('・')} が無い（落ちても Issue が立たない）`);
    }
    // ゲームの QA は共通部品 game-qa を呼ぶ（写しだと、版の固定・時間切れの直しが届かない。同じ incident）
    if (paths.has('index.html') && paths.has('sw.js') && paths.has('qa/run.mjs') && !called.has('game-qa')) flag('call:game-qa', 'ゲームの QA が共通部品 game-qa を呼んでいない（template/.github/workflows/qa.yml を写す。検査の名前は qa / qa になる）');

    for (const o of out) lines.push(`[${r}] ${o}`);
  } catch (e) { skipped.push(`${r}（${e instanceof OverBudget ? `${e.message}ので見なかった` : e.message}）`); }
  return { lines, skipped };
});
for (const x of results) { lines.push(...x.lines); skipped.push(...x.skipped); }

// 公開リポジトリなのに repos.txt に無いもの（新作を一覧に足し忘れると、週次まとめ・成績表・CI 時間・このずれの検査のどれにも出ない。
// 2026-11-07 kengen-check が README にはあるのにワークフローの一覧から抜けていた。incidents/2026-11-07-repo-list-conflicts.md）
if (!LOCAL_ROOT) {
  try {
    const known = new Set([...readRepos().map((x) => x.name), 'shared-workflows']);
    // 作りかけの新作（開いている「題材:」Issue に repo: の行がある）は、公開の日に game-dev.md A 手順8 で足すので、まだ出さない。
    // Create repo は作り始めに公開のリポジトリ（README だけ）を作るため、作りかけが毎朝「一覧に無い」と出て、本当の足し忘れに混ざっていた
    // （2026-11-29 shike-yomi・shio-yomi。incidents/2026-11-29-common-check-rows-left-open.md）。Issue を閉じても残っていれば出す。
    const wip = new Set();
    let url = `repos/${OWNER}/shared-workflows/issues?state=open&per_page=100`;
    for (let n = 0; url && n < 10; n++) {
      const { body, headers } = await getApi(url, { full: true });
      for (const i of body) if (!i.pull_request && /^題材[:：]/.test(i.title || '') && repoOf(i.body)) wip.add(repoOf(i.body));
      url = nextLink(headers);
    }
    for (const x of (await allOwnerRepos()).values()) {
      if (x.fork || x.archived || x.private || known.has(x.name) || wip.has(x.name)) continue;
      lines.push(`[${x.name}] repos.txt に無い公開リポジトリ（名前の順の位置に「${x.name} game」などを1行足す。見ないなら ignore と理由）`);
    }
  } catch (e) { skipped.push(`repos.txt との突き合わせ（${e.message}）`); }
}

if (only) lines.splice(0, lines.length, ...lines.filter((l) => only.test(l)));
if (lines.length) console.log(lines.join('\n'));
// 1本も見られなかったのに「無い」と言わない（2026-11-23 鍵が効かず全部 401 なのに「見つかりませんでした」と出ていた）
else if (skipped.length) console.log('ずれは見つかりませんでした（ただし下の確かめられなかったものは見ていない）');
else console.log('ずれは見つかりませんでした');
if (skipped.length) { console.log(`\n確かめられなかった: ${skipped.join('、')}`); if (process.env.DRIFT_STRICT) process.exitCode = 3; }
if (!LOCAL_ROOT) {
  const u = reportUsage('ひな形からのずれ');
  if (u.warn) console.log(`\n⏱ ${u.text}。時間切れが近い（予算の ${u.rate}%）`);
}
