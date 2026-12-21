// リファクタリングの候補を測って順番に並べる（依存なし・Claude は使わない。どの AI でも人でも使える）。
// 手順は routines/dev-flow.md「K. リファクタリングを常に回す」・routines/service-improve.md「リファクタリング（毎回1つ）」。
// 使い方:
//   node scripts/refactor-scan.mjs <リポジトリのフォルダ> [--top 10] [--lcov coverage/lcov.info] [--json]
//   node scripts/refactor-scan.mjs <フォルダ> --check     docs/refactor-baseline.json より悪くなったら止める（ラチェット）
//   node scripts/refactor-scan.mjs <フォルダ> --write-baseline   今の点数を基準にする（良くなったときだけ書き直す）
//   node scripts/refactor-scan.mjs --self-test
// 測るもの（コード＝src/・public/ の .js .mjs。test/ と node_modules は除く）:
//   複雑さ（関数ごとの分岐の数＋1。目安 10 以下）・関数の長さ（目安 60 行以下）・入れ子の深さ（目安 4 以下）・
//   重なり（同じ6行のかたまりが2か所以上にあるか）・カバレッジ（--lcov があるとき。低いほど「直す前に試験を足す」が先）。
// 点数（高いほど先に整える）= Σ(複雑さ-10)+Σ(関数の長さ-60)/10+Σ(深さ-4)*2+重なった行/6+(100-行カバレッジ)/10。
// 限界: 構文木を作らず、括弧の数え上げと正規表現で近づける（目安であって正確ではない）。文字列・コメントの中は数えない。
// 設定（任意）: docs/design/quality.json の "refactor": {"max_complexity":10,"max_fn_lines":60,"max_depth":4,"dup_window":6,"include":["src/","public/"]}
// 出典: Martin Fowler『Refactoring 第2版』（ふるまいを変えずに構造を直す・小さな歩幅・試験が前提）／
//   McCabe「A Complexity Measure」1976（循環的複雑度）／Adam Tornhill『Software Design X-Rays』（変更が多い所×複雑な所を先に直す）。
import { symlinkSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const DEFAULTS = { max_complexity: 10, max_fn_lines: 60, max_depth: 4, dup_window: 6, include: ['src/', 'public/'] };
const SKIP_DIR = new Set(['node_modules', '.git', '.tools', '.shared-workflows', 'coverage', 'dist', 'test', 'tests', 'qa', 'vendor']);
const NOT_FN = new Set(['if', 'for', 'while', 'switch', 'catch', 'with', 'return', 'function']);

// コメントと文字列の中身を空白にする（行の数は変えない）
export function stripNoise(src) {
  let out = '', i = 0;
  const n = src.length;
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? n : e; out += blank(src.slice(i, j)); i = j; }
    else if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; out += blank(src.slice(i, j)); i = j; }
    else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; else if (c !== '`' && src[j] === '\n') break; j++; }
      out += c + blank(src.slice(i + 1, j)) + (src[j] === c ? c : ''); i = j + 1;
    } else { out += c; i++; }
  }
  return out;
}

const DECISION = /\bif\b|\bfor\b|\bwhile\b|\bcase\b|\bcatch\b|&&|\|\||\?\?(?!=)|\?(?![.?:])(?=[^:]*:)/g;
export const complexityOf = (body) => 1 + (body.match(DECISION) || []).length;
export function depthOf(body) {
  let d = 0, max = 0;
  for (const ch of body) { if (ch === '{') { d++; if (d > max) max = d; } else if (ch === '}') d--; }
  return max;
}

// 関数（名前つきの function・メソッド・アロー関数で本体が { } のもの）を見つける
export function functions(clean) {
  const re = /(?:\bfunction\s*\*?\s*([\w$]+)?\s*\([^)]*\)\s*\{|\b([\w$]+)\s*\([^)]*\)\s*\{|(?:\b([\w$]+)\s*=\s*)?(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>\s*\{)/g;
  const list = [];
  let m;
  while ((m = re.exec(clean))) {
    const name = m[1] || m[2] || m[3] || '(無名)';
    if (m[2] && NOT_FN.has(m[2])) continue;
    const open = m.index + m[0].length - 1;
    let d = 0, j = open;
    for (; j < clean.length; j++) { if (clean[j] === '{') d++; else if (clean[j] === '}') { d--; if (d === 0) break; } }
    if (d !== 0) continue;
    const body = clean.slice(open, j + 1);
    const line = clean.slice(0, m.index).split('\n').length;
    list.push({ name, line, lines: body.split('\n').length, complexity: complexityOf(body), depth: depthOf(body) });
  }
  return list;
}

// 同じ window 行のかたまりが2か所以上にある行の数（正規化した行で比べる。短い行・括弧だけの行は数えない）
export function duplicates(files, window) {
  const seen = new Map(); // ハッシュ → [{f, i}]
  const per = new Map(files.map((f) => [f.path, new Set()]));
  for (const f of files) {
    const rows = [];
    f.clean.split('\n').forEach((l, idx) => { const t = l.trim().replace(/\s+/g, ' '); if (t.length > 3) rows.push({ t, idx }); });
    for (let i = 0; i + window <= rows.length; i++) {
      const key = rows.slice(i, i + window).map((r) => r.t).join('\n');
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push({ f: f.path, rows: rows.slice(i, i + window).map((r) => r.idx) });
    }
  }
  for (const hits of seen.values()) {
    if (hits.length < 2) continue;
    for (const h of hits) for (const idx of h.rows) per.get(h.f).add(idx);
  }
  return new Map([...per].map(([k, v]) => [k, v.size]));
}

export function parseLcov(text) {
  const out = new Map();
  let cur = null;
  for (const l of text.split('\n')) {
    if (l.startsWith('SF:')) cur = { path: l.slice(3).trim(), lf: 0, lh: 0 };
    else if (cur && l.startsWith('LF:')) cur.lf = +l.slice(3);
    else if (cur && l.startsWith('LH:')) cur.lh = +l.slice(3);
    else if (l === 'end_of_record' && cur) { out.set(cur.path, cur.lf ? Math.round((100 * cur.lh) / cur.lf) : 100); cur = null; }
  }
  return out;
}

export function score(f, cfg, cov, dup) {
  let s = 0;
  for (const fn of f.fns) s += Math.max(0, fn.complexity - cfg.max_complexity) + Math.max(0, fn.lines - cfg.max_fn_lines) / 10 + Math.max(0, fn.depth - cfg.max_depth) * 2;
  s += dup / 6;
  if (cov != null) s += (100 - cov) / 10;
  return Math.round(s * 10) / 10;
}

function walk(dir, root, include, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (SKIP_DIR.has(name)) continue;
    let st;
    try { st = statSync(p); } catch { continue; } // 切れたシンボリックリンクで止まらない（2026-12-21 の incident）
    if (st.isDirectory()) { walk(p, root, include, out); }
    else if (/\.(m?js)$/.test(name) && !/\.min\.|\.test\./.test(name)) {
      const rel = relative(root, p).replace(/\\/g, '/');
      if (include.some((x) => rel.startsWith(x))) out.push(rel);
    }
  }
  return out;
}

export function config(root) {
  const f = join(root, 'docs/design/quality.json');
  let r = {};
  try { r = JSON.parse(readFileSync(f, 'utf8')).refactor || {}; } catch { /* 無ければ既定 */ }
  return { ...DEFAULTS, ...r };
}

export function scan(root, { lcov } = {}) {
  const cfg = config(root);
  const paths = walk(root, root, cfg.include);
  const files = paths.map((p) => { const clean = stripNoise(readFileSync(join(root, p), 'utf8')); return { path: p, clean, fns: functions(clean) }; });
  const dup = duplicates(files, cfg.dup_window);
  let cov = new Map();
  const lf = lcov || (existsSync(join(root, 'coverage/lcov.info')) ? join(root, 'coverage/lcov.info') : null);
  if (lf && existsSync(lf)) cov = parseLcov(readFileSync(lf, 'utf8'));
  const covOf = (p) => { for (const [k, v] of cov) if (k === p || k.endsWith('/' + p)) return v; return null; };
  const rows = files.map((f) => {
    const c = covOf(f.path);
    const worst = [...f.fns].sort((a, b) => b.complexity - a.complexity)[0];
    return { path: f.path, score: score(f, cfg, c, dup.get(f.path) || 0), dup: dup.get(f.path) || 0, coverage: c, fns: f.fns.length, worst: worst ? `${worst.name}（複雑さ${worst.complexity}・${worst.lines}行・深さ${worst.depth}）` : '', lines: f.clean.split('\n').length };
  }).sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  return { cfg, rows, total: Math.round(rows.reduce((s, r) => s + r.score, 0) * 10) / 10 };
}

// 基準より悪くなったファイル（新しく点数がついたファイルも）を返す
export function regressions(rows, baseline) {
  const base = baseline.files || {};
  return rows.filter((r) => r.score > (base[r.path] ?? 0)).map((r) => ({ path: r.path, from: base[r.path] ?? 0, to: r.score }));
}

export function markdown(res, top) {
  const head = '| 順 | ファイル | 点数 | いちばん複雑な関数 | 重なった行 | カバレッジ |\n| ---: | --- | ---: | --- | ---: | ---: |';
  const body = res.rows.slice(0, top).filter((r) => r.score > 0).map((r, i) => `| ${i + 1} | ${r.path} | ${r.score} | ${r.worst} | ${r.dup} | ${r.coverage == null ? '—' : r.coverage + '%'} |`);
  return `合計 ${res.total} 点（ファイル ${res.rows.length} 個・低いほどよい）\n\n${body.length ? [head, ...body].join('\n') : '整えたほうがよい所は見つからなかった。'}`;
}

function selfTest() {
  const fail = [];
  const ok = (c, m) => { if (!c) fail.push(m); };
  // 1. コメント・文字列は数えない
  const s = stripNoise("const a = 'if (x) {'; // while\n/* for\n*/ const b = `${1}`;\n");
  ok(!/if|while|for/.test(s) && s.split('\n').length === 4, 'コメントと文字列の中身が消え、行数が変わらない');
  // 2. 関数と複雑さ
  const src = "export function a(x) {\n  if (x && x.y) { return 1; }\n  for (const i of x) { if (i) return 2; }\n  return x ? 3 : 4;\n}\nconst b = (y) => {\n  return y;\n};\nclass K { m(z) { while (z) { z--; } } }\n";
  const fns = functions(stripNoise(src));
  const fa = fns.find((f) => f.name === 'a'), fb = fns.find((f) => f.name === 'b'), fm = fns.find((f) => f.name === 'm');
  ok(fa && fa.complexity === 6 && fa.lines === 5, `a の複雑さ6・5行: ${JSON.stringify(fa)}`);
  ok(fb && fb.complexity === 1, 'アロー関数も見つける');
  ok(fm && fm.complexity === 2, 'メソッドも見つける');
  ok(!fns.some((f) => f.name === 'if' || f.name === 'for'), 'if・for を関数と見ない');
  ok(depthOf('{ { { } } }') === 3, '深さを数える');
  // 3. 重なり
  const block = ['aaaaaa = 1;', 'bbbbbb = 2;', 'cccccc = 3;', 'dddddd = 4;', 'eeeeee = 5;', 'ffffff = 6;'].join('\n');
  const d = duplicates([{ path: 'x.js', clean: block + '\nzzzzzz;\n' }, { path: 'y.js', clean: 'qqqqqq;\n' + block }], 6);
  ok(d.get('x.js') === 6 && d.get('y.js') === 6, `同じ6行は両方に数える: ${[...d]}`);
  ok(duplicates([{ path: 'x.js', clean: block }], 6).get('x.js') === 0, '1か所だけなら数えない');
  // 4. lcov
  ok(parseLcov('SF:/r/src/a.js\nLF:10\nLH:9\nend_of_record\n').get('/r/src/a.js') === 90, 'lcov の行カバレッジ');
  // 5. 点数・ラチェット・設定
  const root = mkdtempSync(join(tmpdir(), 'refactor-scan-'));
  try {
    const w = (p, t) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); };
    const big = `export function big(x) {\n${Array.from({ length: 14 }, (_, i) => `  if (x === ${i}) return ${i};`).join('\n')}\n  return 0;\n}\n`;
    w('src/big.js', big);
    w('src/small.js', 'export const f = (x) => {\n  return x;\n};\n');
    w('test/big.test.js', big.replace(/big/g, 'big2'));
    // 切れたシンボリックリンクと .shared-workflows/（CI が検査部品を置く所）は読まずに飛ばす
    symlinkSync(join(root, 'nowhere'), join(root, 'src/dangling'));
    w('.shared-workflows/scripts/x.js', big);
    let r = scan(root);
    ok(r.rows.length === 2, 'test/・.shared-workflows/・切れたリンクは数えない（落ちない）');
    ok(r.rows[0].path === 'src/big.js' && r.rows[0].score === 5 && r.rows[1].score === 0, `複雑さ15→点数5: ${JSON.stringify(r.rows.map((x) => [x.path, x.score]))}`);
    const base = { files: Object.fromEntries(r.rows.map((x) => [x.path, x.score])) };
    ok(regressions(r.rows, base).length === 0, '同じなら悪化なし');
    w('src/big.js', big.replace('  return 0;', '  if (x > 99) return 1;\n  return 0;'));
    ok(regressions(scan(root).rows, base).length === 1, '1つ増えたら悪化');
    w('src/new.js', big.replace(/big/g, 'newer'));
    ok(regressions(scan(root).rows, base).some((x) => x.path === 'src/new.js'), '新しい重いファイルも悪化');
    w('docs/design/quality.json', JSON.stringify({ refactor: { max_complexity: 30 } }));
    ok(scan(root).rows.every((x) => x.dup === 0 || x.score >= 0) && scan(root).rows.find((x) => x.path === 'src/big.js').score < 5, 'quality.json で目安を変えられる');
  } finally { rmSync(root, { recursive: true, force: true }); }
  if (fail.length) { console.error(fail.map((f) => `::error::refactor-scan 自己テスト: ${f}`).join('\n')); process.exit(1); }
  console.log('refactor-scan: 自己テスト OK');
}

const [first, ...rest] = process.argv.slice(2);
const opt = (n, def) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : def; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (first === '--self-test') selfTest();
  else if (first) {
    const res = scan(first, { lcov: opt('--lcov') });
    const bf = join(first, 'docs/refactor-baseline.json');
    if (rest.includes('--write-baseline')) {
      const old = existsSync(bf) ? JSON.parse(readFileSync(bf, 'utf8')) : { files: {} };
      const bad = regressions(res.rows, old);
      if (existsSync(bf) && bad.length) { console.error(`::error::基準より悪くなったファイルがある（${bad.map((b) => b.path).join('・')}）。基準は良くなったときだけ書き直す`); process.exit(1); }
      writeFileSync(bf, JSON.stringify({ note: 'refactor-scan.mjs の基準。点数が上がるとき（悪化）は --check が止める。手で上げない', files: Object.fromEntries(res.rows.filter((r) => r.score > 0).map((r) => [r.path, r.score])) }, null, 2) + '\n');
      console.log(`refactor-scan: 基準を書いた（合計 ${res.total} 点）`); process.exit(0);
    }
    if (rest.includes('--json')) console.log(JSON.stringify(res, null, 2));
    else console.log(markdown(res, +(opt('--top', 10))));
    if (rest.includes('--check')) {
      const base = existsSync(bf) ? JSON.parse(readFileSync(bf, 'utf8')) : { files: {} };
      const bad = regressions(res.rows, base);
      if (bad.length) { console.error(bad.map((b) => `::error::${b.path} が基準より悪くなった（${b.from} → ${b.to} 点）。整えるか、同じ PR で別の所を整えて合計を戻す`).join('\n')); process.exit(1); }
      console.log('refactor-scan: 基準より悪くなったファイルなし');
    }
  } else { console.error('使い方: node scripts/refactor-scan.mjs <フォルダ> [--top N] [--lcov ファイル] [--json] [--check] [--write-baseline] / --self-test'); process.exit(2); }
}
