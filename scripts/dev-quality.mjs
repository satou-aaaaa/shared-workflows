// テストから作る開発（TDD・BDD・DDD）のうち、機械で確かめられる所を見る（Claude は使わない。どの AI でも人でも使える）。
// 手順は routines/dev-flow.md「H. テストから作る」。PR の Design doc（.github/workflows/design-doc.yml）が回す。
// 使い方:
//   node scripts/dev-quality.mjs check <リポジトリのフォルダ> [--base <比べる元>] [--mode warn|fail]
//   node scripts/dev-quality.mjs --self-test
// 見ること（設定は docs/design/quality.json。無ければ既定の値）:
//   1. test-change：コード（code）を変えたのに、テスト（tests）を1つも変えていない（--base のときだけ）。要らなければ PR の本文に「テスト不要: <理由>」
//   2. ac-trace：状態が「実装中」「完了」のデザインドックの受け入れ条件（### AC-…）の番号が、テストのどこにも出てこない。番号が2つのドックで重なる
//   3. coverage：coverage.lines・coverage.branches があるとき、node --test のカバレッジ（行・分岐）がその値より低い
//   4. domain：domain のファイルが外側（fetch・env.・DB・画面・保存）を使う、domain の外のファイルを import する
//   5. glossary：domain のファイルが export する名前が、デザインドックの用語表（「コードでの名前」の列）に無い（glossary_ignore で外す）
//   6. layers：クリーンアーキテクチャの依存の向き（ADR-0009）。quality.json の layers に、内側から外側の順で
//      [{"name":"domain","paths":["src/domain/**"],"pure":true},{"name":"usecase","paths":["src/usecase/**"],"pure":true},
//       {"name":"adapter","paths":["src/adapters/**"]},{"name":"framework","paths":["src/worker.js","public/**/*.js"]}] と書く。
//      内側のファイルが外側のファイルを import していたら止める（依存は内側へだけ）。pure の層は外側の道具（fetch・env.・DB・画面・保存）も使わない。
//      どの層にも入らないファイルは見ない。層ごとの export の名前は用語表に載せなくてよい（それは domain の検査）。
//   7. refactor：docs/refactor-baseline.json があるとき、整える点数（refactor-scan.mjs）が基準より悪くなったファイル（新しい悪いファイルも）。
//      基準は良くなったときだけ `node scripts/refactor-scan.mjs <repo> --write-baseline` で書き直す（悪化は書き直せない）。
// 出し方：--mode warn（既定）は知らせだけ。fail は止める。quality.json の strict に書いた検査（例 ["domain","coverage"]）は warn でも止める
//   （入れはじめは知らせだけにして、慣れたものから strict に足す）。
// 考え方: Kent Beck「Canon TDD」・Dan North／Martin Fowler「Given When Then」・Eric Evans／Martin Fowler「Bounded Context」・
//   Node.js「Collecting code coverage」（routines/dev-flow.md「調べた要点と出典」）。
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanGitEnv } from './lib/git-env.mjs';

export const CHECKS = ['test-change', 'ac-trace', 'coverage', 'domain', 'glossary', 'layers', 'refactor'];
// 整える点数のラチェット（docs/refactor-baseline.json があるときだけ。無い／読めないときは何もしない）
const refactorScan = await import('./refactor-scan.mjs').catch(() => null);
const DEFAULTS = { code: ['src/**', 'public/**/*.js'], tests: ['test/**', 'tests/**', 'qa/**'], domain: [], glossary_ignore: [], strict: [] };
// 内側（ドメイン）に置かないもの：通信・環境・DB・画面・端末の保存
export const FORBIDDEN = [
  [/\bfetch\s*\(/, '通信（fetch）'],
  [/\benv\.[A-Z_a-z]/, '環境（env.）'],
  [/\.prepare\s*\(|\bD1Database\b/, 'DB（D1）'],
  [/\bdocument\.|\bwindow\./, '画面（document・window）'],
  [/\blocalStorage\b|\bsessionStorage\b/, '端末の保存（localStorage）'],
  [/\bnew\s+(Request|Response)\b/, 'HTTP（Request・Response）'],
];

const globRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);
const matchAny = (globs, f) => globs.some((g) => globRe(g).test(f));
const walk = (root, dir = '') => readdirSync(join(root, dir)).flatMap((n) => {
  if (n === 'node_modules' || n.startsWith('.')) return [];
  const p = dir ? `${dir}/${n}` : n;
  return statSync(join(root, p)).isDirectory() ? walk(root, p) : [p];
});
export const config = (root) => {
  const p = join(root, 'docs/design/quality.json');
  return { ...DEFAULTS, ...(existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}) };
};
const frontStatus = (text) => (((text.match(/^---\n[\s\S]*?^status:\s*(.*)$/m) || [])[1]) || '').trim();
const section = (text, title) => {
  const start = text.search(new RegExp(`^## ${title}\\s*$`, 'm'));
  if (start < 0) return '';
  const rest = text.slice(start).replace(/^.*\n/, '');
  const end = rest.search(/^## /m);
  return end < 0 ? rest : rest.slice(0, end);
};
const designDocs = (root) => {
  const d = join(root, 'docs/design');
  return existsSync(d) ? readdirSync(d).filter((f) => /^\d{4}-.+\.md$/.test(f)).map((f) => ({ f: `docs/design/${f}`, text: readFileSync(join(d, f), 'utf8') })) : [];
};
// 受け入れ条件の番号（### AC-… の見出し）
export const acIds = (text) => [...section(text, '受け入れ条件').matchAll(/^### (AC-[A-Za-z0-9-]+)/gm)].map((m) => m[1]);
// 用語表の「コードでの名前」の列（表の3列目。・ や , で区切ってよい）
export const glossaryNames = (text) => section(text, '用語').split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l))
  .slice(1).flatMap((l) => (l.split('|')[3] || '').split(/[・,、\s]+/).map((s) => s.replace(/[`()（）]/g, '').trim()).filter(Boolean));

const git = (root, args) => execFileSync('git', ['-C', root, ...args], { env: cleanGitEnv(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const changed = (root, base) => {
  const mb = git(root, ['merge-base', base, 'HEAD']).trim();
  const tracked = git(root, ['diff', '--name-status', '--no-renames', mb]).split('\n').filter(Boolean).map((l) => { const [st, f] = l.split('\t'); return { st: st[0], f }; });
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean).map((f) => ({ st: 'A', f }));
  return [...tracked, ...untracked];
};

export function findings(root, { base, body = '' } = {}) {
  const c = config(root);
  const out = []; // { check, msg }
  const add = (check, msg) => out.push({ check, msg });
  const files = walk(root);
  const testFiles = files.filter((f) => matchAny(c.tests, f));

  // 1. test-change
  if (base) {
    const ch = changed(root, base).filter((x) => x.st !== 'D');
    const code = ch.filter((x) => matchAny(c.code, x.f) && !matchAny(c.tests, x.f)).map((x) => x.f);
    const tests = ch.filter((x) => matchAny(c.tests, x.f));
    const waiver = (body.match(/^\s*テスト不要[:：][ \t]*(\S.{3,})$/m) || [])[1];
    if (code.length && !tests.length && !waiver) add('test-change', `コードを変えたのにテストを変えていない（${code.slice(0, 5).join('・')}${code.length > 5 ? ' ほか' : ''}）。先に落ちるテストを書く。要らなければ PR の本文に「テスト不要: <理由>」`);
  }

  // 2. ac-trace
  const docs = designDocs(root);
  const seen = new Map();
  const testText = testFiles.map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
  for (const { f, text } of docs) {
    for (const id of acIds(text)) {
      if (seen.has(id)) add('ac-trace', `${id} が ${seen.get(id)} と ${f} で重なっている（ドックごとに別の番号に。例 AC-KIGEN-1）`);
      seen.set(id, f);
      if (!['実装中', '完了'].includes(frontStatus(text))) continue;
      if (!new RegExp(`\\b${id}\\b`).test(testText)) add('ac-trace', `${f} の受け入れ条件 ${id} が、テスト（${c.tests.join('・')}）のどこにも出てこない（テストの名前に ${id} を入れる）`);
    }
  }

  // 3. coverage
  if (c.coverage && (c.coverage.lines || c.coverage.branches)) {
    const args = ['--test', '--experimental-test-coverage', ...(c.coverage.include || []).map((g) => `--test-coverage-include=${g}`), ...(c.coverage.exclude || []).map((g) => `--test-coverage-exclude=${g}`), ...(c.coverage.files || [])];
    const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 600000 });
    // 表の「all files | 行 | 分岐 | 関数 |」
    const m = (r.stdout || '').match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/);
    if (!m) add('coverage', `カバレッジが読めなかった（node ${args.join(' ')} の終わり：${(r.stdout || r.stderr || '').trim().split('\n').slice(-3).join(' / ')}）`);
    else {
      if (c.coverage.lines && Number(m[1]) < c.coverage.lines) add('coverage', `行のカバレッジ ${m[1]}% が下限 ${c.coverage.lines}% より低い（テストを足す。下限を下げるときは ADR）`);
      if (c.coverage.branches && Number(m[2]) < c.coverage.branches) add('coverage', `分岐のカバレッジ ${m[2]}% が下限 ${c.coverage.branches}% より低い（if の両側を確かめるテストを足す。下限を下げるときは ADR）`);
    }
  }

  // 4. domain・5. glossary
  const domainFiles = files.filter((f) => matchAny(c.domain, f));
  const glossary = new Set([...docs.flatMap((d) => glossaryNames(d.text)), ...c.glossary_ignore]);
  for (const f of domainFiles) {
    const text = readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const [re, what] of FORBIDDEN) if (re.test(text)) add('domain', `${f}（ドメイン）が外側の${what}を使っている。外側（src/worker.js・画面の .js）に出し、値を引数で渡す`);
    for (const m of text.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]|\bimport\s*\(\s*['"](\.[^'"]+)['"]/g)) {
      const target = normalize(join(dirname(f), m[1] || m[2])).replace(/\\/g, '/');
      if (!matchAny(c.domain, target)) add('domain', `${f}（ドメイン）が外側の ${target} を import している（ドメインはドメインだけを読む）`);
    }
    if (docs.length) {
      const names = [...text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
      const missing = names.filter((n) => !glossary.has(n));
      if (missing.length) add('glossary', `${f} の ${missing.join('・')} が用語表（デザインドックの「用語」の「コードでの名前」）に無い。言葉を表に足すか、道具の名前なら quality.json の glossary_ignore に足す`);
    }
  }
  // 6. layers（内側から外側の順。内側が外側を import しない。pure の層は外側の道具を使わない）
  if (Array.isArray(c.layers) && c.layers.length) {
    const layerOf = (f) => c.layers.findIndex((l) => matchAny(l.paths || [], f));
    const codeFiles = files.filter((f) => /\.(m?js)$/.test(f) && !matchAny(c.tests, f));
    for (const f of codeFiles) {
      const mine = layerOf(f);
      if (mine < 0) continue;
      const text = readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      if (c.layers[mine].pure) for (const [re, what] of FORBIDDEN) if (re.test(text)) add('layers', `${f}（${c.layers[mine].name} 層）が外側の${what}を使っている。外側の層（adapter・framework）に出し、値を引数で渡す`);
      for (const m of text.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]|\bimport\s*\(\s*['"](\.[^'"]+)['"]/g)) {
        const target = normalize(join(dirname(f), m[1] || m[2])).replace(/\\/g, '/');
        const theirs = layerOf(target);
        if (theirs > mine) add('layers', `${f}（${c.layers[mine].name} 層）が外側の ${target}（${c.layers[theirs].name} 層）を import している。依存は内側へだけ（使う側が外側から渡す）`);
      }
    }
  }
  // 7. refactor（整える点数のラチェット）
  const bf = join(root, 'docs/refactor-baseline.json');
  if (refactorScan && existsSync(bf)) {
    const res = refactorScan.scan(root);
    for (const b of refactorScan.regressions(res.rows, JSON.parse(readFileSync(bf, 'utf8')))) add('refactor', `${b.path} が基準より悪くなった（整える点数 ${b.from} → ${b.to}）。整えるか、同じ PR で別の所を整えて戻す（基準は良くなったときだけ書き直す。routines/dev-flow.md K）`);
  }
  return out;
}

export function judge(list, { mode = 'warn', strict = [] } = {}) {
  const errors = []; const notices = [];
  for (const { check, msg } of list) (mode === 'fail' || strict.includes(check) ? errors : notices).push(`[${check}] ${msg}`);
  return { errors, notices };
}

function selfTest() {
  const fail = [];
  const ok = (cond, msg) => { if (!cond) fail.push(msg); };
  const root = mkdtempSync(join(tmpdir(), 'dev-quality-'));
  const w = (p, t) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); };
  const g = (...a) => execFileSync('git', ['-C', root, ...a], { env: cleanGitEnv(), encoding: 'utf8' });
  const has = (list, check, word = '') => list.some((x) => x.check === check && x.msg.includes(word));
  try {
    const doc = (status, extra = '') => `---\nstatus: ${status}\n---\n# x\n\n## 用語\n\n| 言葉 | 意味 | コードでの名前 |\n| --- | --- | --- |\n| 期限 | 届け出の締め切り | \`dueDate\` |\n${extra}\n## 境界\n\nなし\n\n## 受け入れ条件\n\n### AC-K-1：期限が出る\n\n- 前提 a\n- もし b\n- ならば c\n\n## 設計\n`;
    w('docs/design/0001-x.md', doc('下書き'));
    w('src/domain/due.js', "export function dueDate(d) { return d; }\n");
    w('src/worker.js', "import { dueDate } from './domain/due.js';\nexport default { fetch() { return new Response(dueDate(1)); } };\n");
    w('test/due.test.js', "import test from 'node:test';\nimport assert from 'node:assert';\nimport { dueDate } from '../src/domain/due.js';\ntest('AC-K-1 期限が出る', () => assert.equal(dueDate(1), 1));\n");
    w('docs/design/quality.json', JSON.stringify({ domain: ['src/domain/**'], coverage: { lines: 90, include: ['src/domain/**'] } }));
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('add', '-A'); g('commit', '-qm', 'base');
    let r = findings(root, { base: 'main' });
    ok(r.length === 0, `きれいな形は何も出ない: ${r.map((x) => x.msg).join(' / ')}`);
    // 1. コードだけ変える
    w('src/domain/due.js', "export function dueDate(d) { return d + 0; }\n");
    ok(has(findings(root, { base: 'main' }), 'test-change'), 'コードだけ変えたら出る');
    ok(!has(findings(root, { base: 'main', body: 'テスト不要: 言い回しだけの直し' }), 'test-change'), '「テスト不要: 理由」で消える');
    w('test/due.test.js', readFileSync(join(root, 'test/due.test.js'), 'utf8') + '\n');
    ok(!has(findings(root, { base: 'main' }), 'test-change'), 'テストも変えれば出ない');
    w('README.md', 'x');
    // 2. AC の追跡
    w('docs/design/0001-x.md', doc('実装中').replace('### AC-K-1：期限が出る', '### AC-K-1：期限が出る\n\n- 前提 a\n\n### AC-K-2：二つめ'));
    ok(has(findings(root), 'ac-trace', 'AC-K-2'), '実装中で、テストに無い AC は出る');
    ok(!has(findings(root), 'ac-trace', 'AC-K-1'), 'テストにある AC は出ない');
    w('docs/design/0002-y.md', doc('下書き'));
    ok(has(findings(root), 'ac-trace', '重なっている'), 'ドックをまたいで同じ番号は出る');
    rmSync(join(root, 'docs/design/0002-y.md'));
    w('docs/design/0001-x.md', doc('実装中'));
    // 3. カバレッジ
    w('src/domain/due.js', "export function dueDate(d) { return d; }\nexport function other(x) {\n  if (x) return 1;\n  return 2;\n}\n");
    ok(has(findings(root), 'coverage', '下限'), `カバレッジが下限より低ければ出る: ${findings(root).map((x) => x.msg).join(' / ')}`);
    // 5. 用語表（other は表に無い）
    ok(has(findings(root), 'glossary', 'other'), '用語表に無い export は出る');
    w('docs/design/quality.json', JSON.stringify({ domain: ['src/domain/**'], glossary_ignore: ['other'] }));
    ok(!has(findings(root), 'glossary'), 'glossary_ignore で外せる');
    // 4. ドメインの依存
    w('src/domain/due.js', "import { x } from '../worker.js';\nexport function dueDate(d) { return fetch(d), env.DB; }\n");
    r = findings(root);
    ok(has(r, 'domain', 'fetch') && has(r, 'domain', 'env.') && has(r, 'domain', 'src/worker.js'), `ドメインが外側を使う・読むと出る: ${r.map((x) => x.msg).join(' / ')}`);
    w('src/domain/due.js', "// fetch( はコメントなので数えない\nexport function dueDate(d) { return d; }\n");
    ok(!has(findings(root), 'domain'), 'コメントの中は数えない');
    // 6. 層の依存の向き（クリーンアーキテクチャ）
    w('docs/design/quality.json', JSON.stringify({ glossary_ignore: ['other'], layers: [
      { name: 'domain', paths: ['src/domain/**'], pure: true }, { name: 'usecase', paths: ['src/usecase/**'], pure: true },
      { name: 'adapter', paths: ['src/adapters/**'] }, { name: 'framework', paths: ['src/worker.js'] }] }));
    w('src/usecase/renew.js', "import { dueDate } from '../domain/due.js';\nexport function renew(d) { return dueDate(d); }\n");
    w('src/adapters/d1.js', "import { renew } from '../usecase/renew.js';\nexport const save = (env, d) => env.DB.prepare('x').bind(renew(d));\n");
    ok(!has(findings(root), 'layers'), `外側が内側を読むのはよい: ${findings(root).map((x) => x.msg).join(' / ')}`);
    w('src/domain/due.js', "import { save } from '../adapters/d1.js';\nexport function dueDate(d) { return save(d); }\nexport function other() {}\n");
    ok(has(findings(root), 'layers', 'adapter 層'), '内側（domain）が外側（adapter）を読むと出る');
    w('src/domain/due.js', "export function dueDate(d) { return d; }\nexport function other() {}\n");
    w('src/usecase/renew.js', "export function renew(d) { return fetch(d); }\n");
    ok(has(findings(root), 'layers', '通信'), 'pure の層（usecase）が fetch を使うと出る');
    w('src/adapters/d1.js', "import { handler } from '../worker.js';\nexport const save = () => handler;\n");
    w('src/worker.js', "export const handler = 1;\n");
    ok(has(findings(root), 'layers', 'framework 層'), 'adapter が framework（worker.js）を読むと出る');
    ok(judge(findings(root), { mode: 'warn', strict: ['layers'] }).errors.length > 0, 'strict に layers を書けば warn でも止まる');
    // 7. 整える点数のラチェット
    w('src/usecase/renew.js', 'export function renew(d) { return d; }\n');
    w('src/adapters/d1.js', 'export const save = () => 1;\n');
    w('src/worker.js', 'export const handler = 1;\n');
    w('docs/refactor-baseline.json', JSON.stringify({ files: {} }));
    ok(!has(findings(root), 'refactor'), '悪い所が無ければ出ない');
    w('src/domain/due.js', `export function dueDate(d) {\n${Array.from({ length: 14 }, (_, i) => `  if (d === ${i}) return ${i};`).join('\n')}\n  return 0;\n}\nexport function other() {}\n`);
    ok(has(findings(root), 'refactor', 'src/domain/due.js'), '基準より点数が悪くなったファイルが出る');
    w('docs/refactor-baseline.json', JSON.stringify({ files: { 'src/domain/due.js': 99 } }));
    ok(!has(findings(root), 'refactor'), '基準の中なら出ない');
    // 出し方
    const list = [{ check: 'domain', msg: 'a' }, { check: 'coverage', msg: 'b' }];
    let j = judge(list, { mode: 'warn', strict: ['domain'] });
    ok(j.errors.length === 1 && j.notices.length === 1, 'warn でも strict の検査は止める');
    j = judge(list, { mode: 'fail' });
    ok(j.errors.length === 2, 'fail は全部止める');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  if (fail.length) {
    console.error(fail.map((f) => `::error::dev-quality 自己テスト: ${f}`).join('\n'));
    process.exit(1);
  }
  console.log('dev-quality: 自己テスト OK');
}

const [cmd, ...args] = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (cmd === '--self-test') selfTest();
  else if (cmd === 'check' && args[0]) {
    const root = args[0];
    const list = findings(root, { base: opt('--base'), body: process.env.PR_BODY || '' });
    const { errors, notices } = judge(list, { mode: opt('--mode', 'warn'), strict: config(root).strict });
    for (const n of notices) console.log(`::notice::${n}`);
    if (errors.length) {
      console.error(errors.map((e) => `::error::${e}`).join('\n'));
      console.error('直し方: shared-workflows の routines/dev-flow.md「H. テストから作る」');
      process.exit(1);
    }
    console.log(`dev-quality: ${list.length ? `知らせ ${list.length} 件（止めない）` : '気になる所なし'}`);
  } else {
    console.error('使い方: node scripts/dev-quality.mjs check <フォルダ> [--base <比べる元>] [--mode warn|fail] / --self-test');
    process.exit(2);
  }
}
