// 「落ちる試験から書く」を確かめる（依存なし・Claude は使わない。どの AI でも人でも使える）。
// PR で変えた・足した試験だけを、直す前（--base）のコードに載せて走らせ、落ちるかを見る。
//   落ちた   = 試験が不具合・新しい決まりを本当に捕まえている（赤→緑の赤を踏んだ証拠）
//   通った   = 直す前から通っている試験は、その直しを守っていない。直しの PR（題に 直す・fix・不具合 など）なら止める
// 使い方:
//   node scripts/red-first.mjs <リポジトリのフォルダ> --base origin/main [--title "PR の題"] [--cmd "node --test"] [--mode warn|fail]
//   node scripts/red-first.mjs --self-test
// 抜け道: PR の本文（環境変数 PR_BODY）に「テスト不要: <理由>」か「落ちる試験不要: <理由>」（理由4文字以上）。
// 手順は routines/dev-flow.md「L. 落ちる試験から（赤→緑）」。ローカルで PR を出す前に回す（Actions が止まっていても使える）。
// 出典: Kent Beck「Canon TDD」（先に落ちるのを見る）・routines/common.md「不具合は直す前に落ち、直した後に通るテスト」。
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync, copyFileSync, symlinkSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanGitEnv } from './lib/git-env.mjs';

export const FIX = /直[すし]|修正|fix|revert|hotfix|再発防止|不具合/i;
export const isTestFile = (p) => /^(test|tests)\/.+\.(m?js)$/.test(p);
export const waived = (body) => /(落ちる試験|テスト)不要[:：]\s*\S{4,}/.test(body || '');

const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { env: cleanGitEnv(), encoding: 'utf8' });

// 直す前のコードに、いまの試験だけを載せて走らせる。戻り値 { red: 落ちたか, tests: 走らせた試験, out }
export function runAtBase(root, base, cmd = 'node --test') {
  const names = git(root, 'diff', '--name-only', '--diff-filter=AM', `${base}...HEAD`).split('\n').filter(isTestFile);
  const tests = names.filter((n) => existsSync(join(root, n)));
  if (!tests.length) return { red: null, tests: [], out: '' };
  const tmp = mkdtempSync(join(tmpdir(), 'red-first-'));
  const wt = join(tmp, 'wt');
  try {
    git(root, 'worktree', 'add', '--detach', wt, base);
    for (const t of tests) { mkdirSync(dirname(join(wt, t)), { recursive: true }); copyFileSync(join(root, t), join(wt, t)); }
    if (existsSync(join(root, 'node_modules')) && !existsSync(join(wt, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(wt, 'node_modules'), 'dir');
    const [bin, ...args] = cmd.split(/\s+/);
    const r = spawnSync(bin, [...args, ...tests], { cwd: wt, encoding: 'utf8', timeout: 300000 });
    return { red: r.status !== 0, tests, out: `${r.stdout || ''}${r.stderr || ''}`.split('\n').filter((l) => /fail|not ok|✖|Error/i.test(l)).slice(0, 5).join('\n') };
  } finally {
    try { git(root, 'worktree', 'remove', '--force', wt); } catch { /* 無ければよい */ }
    rmSync(tmp, { recursive: true, force: true });
  }
}

export function judge({ red, tests }, { title = '', body = '', mode = 'warn' }) {
  if (red === null) return { level: FIX.test(title) && !waived(body) ? 'problem' : 'notice', msg: '変えた試験が無い（直しの PR なら、直す前に落ちる試験を足す）' };
  if (red) return { level: 'ok', msg: `試験 ${tests.length} 本が直す前のコードで落ちた（赤を確かめた）` };
  if (waived(body)) return { level: 'notice', msg: '試験は直す前から通っているが、本文に理由がある' };
  return FIX.test(title) ? { level: 'problem', msg: '直しの PR なのに、試験が直す前のコードで通ってしまう（その直しを守っていない）' }
    : { level: 'notice', msg: '試験は直す前のコードでも通る（新しい決まりを捕まえていないかもしれない）' };
}

function selfTest() {
  const fail = [];
  const ok = (c, m) => { if (!c) fail.push(m); };
  const root = mkdtempSync(join(tmpdir(), 'red-first-test-'));
  try {
    const w = (p, t) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); };
    const g = (...a) => git(root, ...a);
    w('src/a.js', 'export const a = () => 1;\n');
    w('test/old.test.js', "import test from 'node:test';\nimport assert from 'node:assert';\nimport { a } from '../src/a.js';\ntest('old', () => assert.ok(a()));\n");
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('add', '-A'); g('commit', '-qm', 'base');
    g('checkout', '-qb', 'fix');
    w('src/a.js', 'export const a = () => 2;\n');
    w('test/new.test.js', "import test from 'node:test';\nimport assert from 'node:assert';\nimport { a } from '../src/a.js';\ntest('AC-X-1 a は2', () => assert.equal(a(), 2));\n");
    g('add', '-A'); g('commit', '-qm', 'fix');
    let r = runAtBase(root, 'main');
    ok(r.red === true && r.tests.join() === 'test/new.test.js', `直す前に落ちる試験は赤: ${JSON.stringify(r)}`);
    ok(judge(r, { title: '不具合を直す' }).level === 'ok', '赤なら ok');
    // 直す前から通る試験
    w('test/pass.test.js', "import test from 'node:test';\nimport assert from 'node:assert';\ntest('いつも通る', () => assert.ok(true));\n");
    w('test/new.test.js', readFileSync(join(root, 'test/pass.test.js'), 'utf8'));
    g('add', '-A'); g('commit', '-qm', 'weak');
    r = runAtBase(root, 'main');
    ok(r.red === false, '通る試験は赤でない');
    ok(judge(r, { title: '不具合を直す' }).level === 'problem', '直しの PR で通るなら問題');
    ok(judge(r, { title: '機能を足す' }).level === 'notice', '機能の PR は知らせだけ');
    ok(judge(r, { title: '不具合を直す', body: '落ちる試験不要: 表示の文言だけの直し' }).level === 'notice', '理由があれば通す');
    ok(!waived('テスト不要: 短'), '理由が短いと通らない');
    // 試験を変えていない
    g('checkout', '-q', 'main'); g('checkout', '-qb', 'nothing'); w('src/a.js', 'export const a = () => 3;\n'); g('add', '-A'); g('commit', '-qm', 'x');
    r = runAtBase(root, 'main');
    ok(r.red === null && judge(r, { title: 'fix: 直す' }).level === 'problem', '直しなのに試験が無ければ問題');
  } finally { rmSync(root, { recursive: true, force: true }); }
  if (fail.length) { console.error(fail.map((f) => `::error::red-first 自己テスト: ${f}`).join('\n')); process.exit(1); }
  console.log('red-first: 自己テスト OK');
}

const [first, ...rest] = process.argv.slice(2);
const opt = (n, def) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : def; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (first === '--self-test') selfTest();
  else if (first && opt('--base')) {
    const res = runAtBase(first, opt('--base'), opt('--cmd', 'node --test'));
    const j = judge(res, { title: opt('--title', ''), body: process.env.PR_BODY || '', mode: opt('--mode', 'warn') });
    console.log(`red-first: ${j.msg}`);
    if (res.red === false) console.log('（直す前のコードで試験は全部通った）');
    if (res.red && res.out) console.log(res.out);
    if (j.level === 'problem') { console.error(`::${opt('--mode', 'warn') === 'fail' ? 'error' : 'warning'}::red-first: ${j.msg}`); if (opt('--mode', 'warn') === 'fail') process.exit(1); }
  } else { console.error('使い方: node scripts/red-first.mjs <フォルダ> --base origin/main [--title 題] [--cmd "node --test"] [--mode warn|fail] / --self-test'); process.exit(2); }
}
