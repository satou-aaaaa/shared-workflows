// デザインドック（docs/design/）と ADR（docs/decisions/）を作る・形を調べる（Claude は使わない。どの AI でも人でも使える）。
// 手順は routines/dev-flow.md。ひな形は template/docs/design/TEMPLATE.md・template/docs/decisions/TEMPLATE.md。
// 使い方:
//   node scripts/design-doc.mjs new <リポジトリのフォルダ> <英小文字-ハイフンの名前> ["題"]   docs/design/NNNN-<名前>.md を作る
//   node scripts/design-doc.mjs adr <リポジトリのフォルダ> "<題>" <英小文字-ハイフンの名前>     docs/decisions/NNNN-<名前>.md を作る
//   node scripts/design-doc.mjs check <リポジトリのフォルダ>                                  形を調べる（ちがえば 1 で終わる）
//   node scripts/design-doc.mjs --self-test                                                    この道具の自己テスト（Lint）
// check が見ること:
//   1. 決まった見出しが、ひな形と同じ順にある（ひな形を直したら、この一覧も直す。--self-test がひな形と比べる）
//   2. 先頭の status が決まった値のどれか
//   3. 状態が「下書き」「提案」から進んだら、「書く:」の注が残っていない・「検討したほかの案」に ### が2つ以上・出典に URL がある
//   4. 番号（NNNN）がフォルダの中で重ならない・名前の形が NNNN-英小文字.md
//   5. 「完了」「採用」で review_by（見直す日）を過ぎたら知らせる（失敗にはしない）
// 考え方: Malte Ubl「Design Docs at Google」と MADR 4.0（routines/dev-flow.md「調べた要点と出典」）。
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const T = join(dirname(fileURLToPath(import.meta.url)), '..', 'template', 'docs');

export const KINDS = {
  design: {
    dir: 'docs/design',
    template: join(T, 'design', 'TEMPLATE.md'),
    headings: ['概要', '背景と課題', '目標', '目標にしないこと', '使う人と場面', '設計', '検討したほかの案', '横断の心配ごと', 'テストと確かめ方', '公開と戻し方', '危ないことと未決のこと', '決めたことの記録', '出典', '変更の記録'],
    status: ['下書き', 'レビュー中', '承認', '実装中', '完了', '取り下げ'],
    early: ['下書き'],
    done: ['完了'],
    options: '検討したほかの案',
  },
  adr: {
    dir: 'docs/decisions',
    template: join(T, 'decisions', 'TEMPLATE.md'),
    headings: ['背景と問題', '決め手', '検討した案', '決めたこと', '結果', '確かめ方', '出典'],
    status: ['提案', '採用', '却下', '廃止', '置き換え'],
    early: ['提案'],
    done: ['採用'],
    options: '検討した案',
  },
};

const today = () => new Date().toISOString().slice(0, 10);
const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const FILE = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

const frontMatter = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').map((l) => l.match(/^([a-z_]+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2].trim()]));
};
const headingsOf = (text) => [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
const section = (text, title) => {
  const start = text.search(new RegExp(`^## ${title}\\s*$`, 'm'));
  if (start < 0) return '';
  const rest = text.slice(start).replace(/^.*\n/, '');
  const end = rest.search(/^## /m);
  return end < 0 ? rest : rest.slice(0, end);
};

const files = (root, kind) => {
  const dir = join(root, KINDS[kind].dir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md' && f !== 'TEMPLATE.md').sort();
};
const nextNumber = (root, kind) => {
  const nums = files(root, kind).map((f) => Number((f.match(FILE) || [])[1] || 0));
  return String(Math.max(0, ...nums) + 1).padStart(4, '0');
};

export function create(root, kind, slug, title) {
  if (!slugOk(slug)) throw new Error(`名前は英小文字・数字とハイフンだけ（例: login-by-mail）: ${slug}`);
  const k = KINDS[kind];
  const path = join(root, k.dir, `${nextNumber(root, kind)}-${slug}.md`);
  mkdirSync(dirname(path), { recursive: true });
  let text = readFileSync(k.template, 'utf8').replaceAll('<YYYY-MM-DD>', today());
  if (title) text = text.replace('<システム・機能の名前>', title).replace('# <システム・機能の名前>', `# ${title}`).replace('# <決めたことを短く（例：DB は D1 を使う）>', `# ${title}`);
  writeFileSync(path, text);
  return path;
}

export function checkFile(kind, name, text, now = today()) {
  const k = KINDS[kind];
  const errors = [];
  const notices = [];
  const where = `${k.dir}/${name}`;
  if (!FILE.test(name)) errors.push(`${where}: 名前は NNNN-英小文字-ハイフン.md（例 0001-login-by-mail.md）`);
  const fm = frontMatter(text);
  if (!fm) {
    errors.push(`${where}: 先頭に --- で囲んだ status などが無い`);
    return { errors, notices };
  }
  const status = (fm.status || '').split(/[：:]/)[0].trim();
  if (!k.status.includes(status)) errors.push(`${where}: status は ${k.status.join('・')} のどれか（いま「${fm.status || ''}」）`);
  const hs = headingsOf(text);
  let last = -1;
  for (const h of k.headings) {
    const i = hs.indexOf(h);
    if (i < 0) errors.push(`${where}: 見出し「## ${h}」が無い（当てはまらなければ見出しは残して「なし（理由）」と書く）`);
    else if (i < last) errors.push(`${where}: 見出し「## ${h}」の順がひな形とちがう`);
    else last = i;
  }
  if (!k.early.includes(status) && k.status.includes(status)) {
    const left = (text.match(/<!-- 書く:/g) || []).length;
    if (left) errors.push(`${where}: 状態が「${status}」なのに「書く:」の注が ${left} 個残っている（書いて消す）`);
    if ((section(text, k.options).match(/^### /gm) || []).length < 2) errors.push(`${where}: 「${k.options}」に ### の案が2つ以上ない（選んだ案とほかの案）`);
    if (!/https?:\/\//.test(section(text, '出典'))) errors.push(`${where}: 「出典」に URL が無い`);
    if (/<[^>\n]*(?:YYYY|システム・機能の名前|書いた人|選んだ案|ほかの案|案1|案2)[^>\n]*>/.test(text)) errors.push(`${where}: ひな形の <…> が残っている`);
  }
  if (k.done.includes(status) && /^\d{4}-\d{2}-\d{2}$/.test(fm.review_by || '') && fm.review_by < now) notices.push(`${where}: 見直す日 ${fm.review_by} を過ぎた（当たった・外れたを「変更の記録」に書き、次の見直す日を入れる）`);
  return { errors, notices };
}

export function check(root, now = today()) {
  const errors = [];
  const notices = [];
  for (const kind of Object.keys(KINDS)) {
    const seen = new Map();
    for (const f of files(root, kind)) {
      const r = checkFile(kind, f, readFileSync(join(root, KINDS[kind].dir, f), 'utf8'), now);
      errors.push(...r.errors);
      notices.push(...r.notices);
      const n = (f.match(/^(\d{4})-/) || [])[1];
      if (n && seen.has(n)) errors.push(`${KINDS[kind].dir}: 番号 ${n} が重なっている（${seen.get(n)} と ${f}。後から足した方を次の空き番号に）`);
      else if (n) seen.set(n, f);
    }
  }
  return { errors, notices };
}

function selfTest() {
  const fail = [];
  const ok = (cond, msg) => { if (!cond) fail.push(msg); };
  // ひな形と見出しの一覧がそろっているか
  for (const [kind, k] of Object.entries(KINDS)) {
    const hs = headingsOf(readFileSync(k.template, 'utf8'));
    ok(JSON.stringify(hs) === JSON.stringify(k.headings), `${kind} のひな形の見出しが一覧とちがう: ${hs.join('・')}`);
  }
  const root = mkdtempSync(join(tmpdir(), 'design-doc-'));
  try {
    const p = create(root, 'design', 'login-by-mail', 'メールでログイン');
    ok(p.endsWith('docs/design/0001-login-by-mail.md'), `番号の振り方: ${p}`);
    ok(check(root).errors.length === 0, `作ったばかりの下書きは通る: ${check(root).errors.join(' / ')}`);
    let text = readFileSync(p, 'utf8');
    writeFileSync(p, text.replace('status: 下書き', 'status: 承認'));
    ok(check(root).errors.some((e) => e.includes('書く:')), '承認で注が残っていたら落ちる');
    // 埋めた形
    text = text.replace('status: 下書き', 'status: 完了').replace(/<!-- 書く:[\s\S]*?-->/g, '本文')
      .replace(/<[^>\n]*(?:YYYY|書いた人|選んだ案|ほかの案)[^>\n]*>/g, 'x').replace('review_by: x', 'review_by: 2000-01-01')
      .replace('## 出典\n', '## 出典\n\n- https://www.industrialempathy.com/posts/design-docs-at-google/\n');
    writeFileSync(p, text);
    const r = check(root);
    ok(r.errors.length === 0, `埋めたら通る: ${r.errors.join(' / ')}`);
    ok(r.notices.some((n) => n.includes('見直す日')), '見直す日を過ぎたら知らせる');
    writeFileSync(p, text.replace('## 目標にしないこと\n', ''));
    ok(check(root).errors.some((e) => e.includes('目標にしないこと')), '見出しが抜けたら落ちる');
    writeFileSync(p, text.replace(/### 案B：x\n/, ''));
    ok(check(root).errors.some((e) => e.includes('2つ以上')), 'ほかの案が無ければ落ちる');
    writeFileSync(p, text);
    const a1 = create(root, 'adr', 'use-d1', 'DB は D1 を使う');
    ok(a1.endsWith('docs/decisions/0001-use-d1.md'), `ADR の番号: ${a1}`);
    writeFileSync(join(root, 'docs/decisions/0001-dup.md'), readFileSync(a1, 'utf8'));
    ok(check(root).errors.some((e) => e.includes('重なっている')), '番号が重なったら落ちる');
    rmSync(join(root, 'docs/decisions/0001-dup.md'));
    ok(create(root, 'adr', 'next', '次').endsWith('0002-next.md'), '次の番号は 0002');
    writeFileSync(a1, readFileSync(a1, 'utf8').replace('status: 提案', 'status: 決めた'));
    ok(check(root).errors.some((e) => e.includes('status は')), '知らない status は落ちる');
    let bad = false;
    try { create(root, 'design', 'Login_Mail'); } catch { bad = true; }
    ok(bad, '英小文字でない名前は断る');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  if (fail.length) {
    console.error(fail.map((f) => `::error::design-doc 自己テスト: ${f}`).join('\n'));
    process.exit(1);
  }
  console.log('design-doc: 自己テスト OK');
}

const [cmd, ...args] = process.argv.slice(2);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (cmd === '--self-test') selfTest();
  else if (cmd === 'new' && args.length >= 2) console.log(create(args[0], 'design', args[1], args[2]));
  else if (cmd === 'adr' && args.length >= 2) {
    const slug = args[2] || '';
    if (!slug) { console.error('ADR の名前（英小文字-ハイフン）を3つめに渡す。例: node scripts/design-doc.mjs adr . "DB は D1 を使う" use-d1'); process.exit(2); }
    console.log(create(args[0], 'adr', slug, args[1]));
  } else if (cmd === 'check' && args.length >= 1) {
    const { errors, notices } = check(args[0]);
    for (const n of notices) console.log(`::notice::${n}`);
    if (errors.length) {
      console.error(errors.map((e) => `::error::${e}`).join('\n'));
      console.error('直し方: shared-workflows の routines/dev-flow.md');
      process.exit(1);
    }
    console.log(`design-doc: 形は OK（デザインドック ${files(args[0], 'design').length}・ADR ${files(args[0], 'adr').length}）`);
  } else {
    console.error('使い方: node scripts/design-doc.mjs new|adr|check <フォルダ> … / --self-test（先頭のコメント）');
    process.exit(2);
  }
}
