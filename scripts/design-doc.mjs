// デザインドック（docs/design/）と ADR（docs/decisions/）を作る・形を調べる・PR で守る（Claude は使わない。どの AI でも人でも使える）。
// 手順は routines/dev-flow.md。ひな形は template/docs/design/TEMPLATE.md・template/docs/decisions/TEMPLATE.md。
// 使い方:
//   node scripts/design-doc.mjs new <リポジトリのフォルダ> <英小文字-ハイフンの名前> ["題"]   docs/design/NNNN-<名前>.md を作る
//   node scripts/design-doc.mjs adr <リポジトリのフォルダ> "<題>" <英小文字-ハイフンの名前>     docs/decisions/NNNN-<名前>.md を作り、一覧を作り直す
//   node scripts/design-doc.mjs index <リポジトリのフォルダ>                                  ADR の一覧 docs/decisions/README.md を作り直す
//   node scripts/design-doc.mjs check <リポジトリのフォルダ>                                  形を調べる（ちがえば 1 で終わる）
//   node scripts/design-doc.mjs pr <リポジトリのフォルダ> --base <比べる元> [--mode fail|warn] PR の段階の検査（check に加えて下の 6・7）
//   node scripts/design-doc.mjs --self-test                                                    この道具の自己テスト（Lint）
// check が見ること:
//   1. 決まった見出しが、ひな形と同じ順にある（ひな形を直したら、この一覧も直す。--self-test がひな形と比べる）
//   2. 先頭の status が決まった値のどれか
//   3. 状態が「下書き」「提案」から進んだら、「書く:」の注が残っていない・ほかの案に ### が2つ以上・出典に URL がある
//   4. 番号（NNNN）がフォルダの中で重ならない・名前の形が NNNN-英小文字.md
//   5. ADR：要約が Y 文（「を選び」「受け入れる」）・決め手が箇条書き・案ごとによい点と悪い点・取り消しやすさと確信の度合いの値・
//      採用なら見直す日と enforced_by（書いたファイルが本当にある）・supersedes と superseded_by が両側でつながる・一覧 README.md が最新
//   （「完了」「採用」で review_by を過ぎたら知らせる。失敗にはしない）
// pr が見ること（PR の Design doc が呼ぶ。比べる元は PR の base）:
//   6. 採用・却下・廃止・置き換えの ADR の本文を書き換えていない・消していない（status・superseded_by・review_by と「見直しの記録」への追記だけ許す。
//      誤字だけ直すときは PR にラベル「ADRの誤字直し」。PR_LABELS で受け取る）
//   7. ADR が要る変更（依存の追加・Cloudflare の設定・DB の形・CSP）なのに ADR を足していない。
//      要らないときは PR の本文に「ADR不要: <理由>」の1行（PR_BODY で受け取る）。足す道は docs/decisions/triggers.json の paths・ignore
// 考え方: Malte Ubl「Design Docs at Google」・MADR 4.0・Y 文と ecADR（Olaf Zimmermann）・Microsoft と AWS の ADR の手引き
//   （routines/dev-flow.md「調べた要点と出典」）。
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const T = join(dirname(fileURLToPath(import.meta.url)), '..', 'template', 'docs');

export const KINDS = {
  design: {
    dir: 'docs/design',
    template: join(T, 'design', 'TEMPLATE.md'),
    headings: ['概要', '背景と課題', '関係する法令', '目標', '目標にしないこと', '使う人と場面', '用語', '境界', '受け入れ条件', '設計', '検討したほかの案', '横断の心配ごと', 'テストと確かめ方', '公開と戻し方', '危ないことと未決のこと', '決めたことの記録', '出典', '変更の記録'],
    status: ['下書き', 'レビュー中', '承認', '実装中', '完了', '取り下げ'],
    early: ['下書き'],
    done: ['完了'],
    options: '検討したほかの案',
  },
  adr: {
    dir: 'docs/decisions',
    template: join(T, 'decisions', 'TEMPLATE.md'),
    headings: ['要約', '背景と問題', '関係する法令', '決め手', '検討した案', '決めたこと', '結果', '確かめ方', '出典', '見直しの記録'],
    status: ['提案', '採用', '却下', '廃止', '置き換え'],
    early: ['提案'],
    done: ['採用'],
    options: '検討した案',
  },
};
// 本文を書き換えてはいけない ADR の状態（追記だけ）
export const FROZEN = ['採用', '却下', '廃止', '置き換え'];
// 役目を終えた ADR（形の検査は、見出しとつながりだけ見る。2026-12-09 incidents/2026-12-09-adr-format-locks-old-adrs.md）
export const RETIRED = ['廃止', '置き換え'];
// #807（2026-12-09）より前の形の ADR：front matter に reversibility の行が無い。採用済みなら本文を直せないので、
// あとから足した形（要約・見直しの記録・reversibility など）は求めない。新しく足す・採用する ADR は pr の検査が新しい形を求める
// （incidents/2026-12-09-adr-format-locks-old-adrs.md の続き）
export const NEW_ONLY_HEADINGS = ['要約', '見直しの記録'];
// デザインドックの用語・境界・受け入れ条件は、ひな形の版2（front matter の template: 2。2026-12-09 に TDD・BDD・DDD を入れた）から。
// template: の無い前のドックは知らせだけ
export const DESIGN_V2_HEADINGS = ['用語', '境界', '受け入れ条件'];
export const isLegacyAdr = (fm, status) => FROZEN.includes(status) && !RETIRED.includes(status) && !Object.hasOwn(fm || {}, 'reversibility');
// 法令を優先する（satou さん 2026-12-15「すべてにおいて法律を優先する形に。再発防止策を」）。決めごと・設計の前に、関係する法令と条文を調べて書く。
// 「関係する法令」の見出しは、デザインドックはひな形の版3（front matter の template: 3）から、ADR は LAW_FROM 以後の日付のものから求める
// （前のものは知らせだけ・採用済みの ADR は書き換えない）。中身は「なし（理由）」か、法令ごとに「決めごととのぶつかり」まで書いた表
export const LAW_HEADING = '関係する法令';
export const LAW_FROM = '2026-12-16';
export const lawRequired = (kind, fm, status) => kind === 'design' ? Number(fm.template) >= 3 : !RETIRED.includes(status) && !isLegacyAdr(fm, status) && DATE.test(fm.date || '') && fm.date >= LAW_FROM;
export function lawErrors(where, body) {
  const t = body.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!t) return [`${where}: 「## ${LAW_HEADING}」が空。法令と条文を表で書く。関係する法令が無いなら「なし（理由を8字以上）」`];
  if (/^なし[（(].{8,}[）)]/.test(t)) return [];
  const rows = t.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1);
  if (!rows.length) return [`${where}: 「## ${LAW_HEADING}」に表の行が無い（| 法令 | 条文・要点 | 決めごととのぶつかり | 出典 |）`];
  const errors = [];
  for (const row of rows) {
    const c = row.split('|').slice(1, -1).map((x) => x.trim());
    const name = (c[0] || '').slice(0, 20);
    if (c.length < 4 || c.some((x) => !x)) errors.push(`${where}: 「${LAW_HEADING}」の行「${name}」は4つの欄（法令・条文・ぶつかり・出典）を全部書く`);
    else if (!/^(なし|あり)/.test(c[2])) errors.push(`${where}: 「${LAW_HEADING}」の行「${name}」のぶつかりは「なし」か「あり→…」で始める`);
    else if (c[2].startsWith('あり') && c[2].length < 15) errors.push(`${where}: 「${LAW_HEADING}」の行「${name}」は、ぶつかるなら誰の義務か・どう直したか（法令が優先）まで書く`);
    else if (!/https?:\/\//.test(c[3])) errors.push(`${where}: 「${LAW_HEADING}」の行「${name}」の出典に URL（e-Gov など一次資料）が無い`);
  }
  return errors;
}
const REVERSIBILITY = ['戻しやすい', '戻しにくい'];
const CONFIDENCE = ['高', '中', '低'];
// ADR が要る変更の見分け方（ここに足したら routines/dev-flow.md「ADR が要る変更」の表も直す）
export const TRIGGERS = [
  { what: '依存（ライブラリ）を足した', test: (f) => /(^|\/)package\.json$/.test(f), deep: 'deps' },
  { what: 'Python の依存を足した', test: (f) => /(^|\/)(requirements[^/]*\.txt|pyproject\.toml)$/.test(f) },
  { what: 'Cloudflare の設定（部品・つなぎ先）を変えた', test: (f) => /(^|\/)wrangler\.(jsonc?|toml)$/.test(f), deep: 'wrangler' },
  { what: 'DB の形を変えた（migrations を足した）', test: (f, st) => st === 'A' && /(^|\/)migrations\/.+\.sql$/.test(f) },
  { what: 'CSP（読み込んでよい外の場所）を変えた', test: (f) => /(^|\/)_headers$/.test(f), deep: 'csp' },
];

const today = () => new Date().toISOString().slice(0, 10);
const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const FILE = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const frontMatter = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').map((l) => l.match(/^([a-z_]+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2].trim()]));
};
const statusOf = (fm) => ((fm && fm.status) || '').split(/[：:]/)[0].trim();
const headingsOf = (text) => [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
const titleOf = (text) => ((text.match(/^# (.+)$/m) || [])[1] || '').trim();
const section = (text, title) => {
  const start = text.search(new RegExp(`^## ${title}\\s*$`, 'm'));
  if (start < 0) return '';
  const rest = text.slice(start).replace(/^.*\n/, '');
  const end = rest.search(/^## /m);
  return end < 0 ? rest : rest.slice(0, end);
};
const subsections = (body) => body.split(/^### /m).slice(1);
const adrRef = (v) => ((v || '').match(/ADR-(\d{4})/) || [])[1];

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
  let text = readFileSync(k.template, 'utf8').replace(/^date: <YYYY-MM-DD>$/m, `date: ${today()}`).replace(/^created: <YYYY-MM-DD>$/m, `created: ${today()}`).replaceAll('| <YYYY-MM-DD> | 下書き |', `| ${today()} | 下書き |`);
  if (title) text = text.replace('title: <システム・機能の名前>', `title: ${title}`).replace('# <システム・機能の名前>', `# ${title}`).replace('# <決めたことを短く（例：DB は D1 を使う）>', `# ${title}`);
  writeFileSync(path, text);
  if (kind === 'adr') writeFileSync(join(root, k.dir, 'README.md'), indexText(root));
  return path;
}

// ADR の一覧（docs/decisions/README.md）。手で直さない（index で作り直す。check が古さを見る）
export function indexText(root) {
  const rows = files(root, 'adr').map((f) => {
    const text = readFileSync(join(root, 'docs/decisions', f), 'utf8');
    const fm = frontMatter(text) || {};
    const n = (f.match(/^(\d{4})/) || [])[1] || '?';
    const st = statusOf(fm) + (adrRef(fm.superseded_by) ? `（→ ADR-${adrRef(fm.superseded_by)}）` : '');
    const due = DATE.test(fm.review_by || '') ? fm.review_by : '';
    return `| [ADR-${n}](${f}) | ${titleOf(text).replace(/\|/g, '｜')} | ${st} | ${fm.date || ''} | ${fm.reversibility || ''} | ${due} |`;
  });
  return [
    '# 決めたことの記録（ADR）の一覧',
    '',
    '<!-- node <shared-workflows>/scripts/design-doc.mjs index . で作り直す。手で直さない（Design doc の検査が古さを見る） -->',
    '',
    '採用した ADR の本文は書き換えない。変えるときは新しい ADR を作って置き換える（shared-workflows の routines/dev-flow.md「ADR」）。',
    '',
    '| 番号 | 決めたこと | 状態 | 日付 | 取り消しやすさ | 見直す日 |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

function checkAdr(root, where, text, fm, status, all) {
  const errors = [];
  const early = KINDS.adr.early.includes(status);
  // つながりは状態によらず見る
  for (const [key, back, want] of [['supersedes', 'superseded_by', null], ['superseded_by', 'supersedes', '置き換え']]) {
    const n = adrRef(fm[key]);
    if (fm[key] && !n) errors.push(`${where}: ${key} は ADR-NNNN の形で書く（いま「${fm[key]}」）`);
    if (!n) continue;
    const other = all.get(n);
    if (!other) { errors.push(`${where}: ${key} の ADR-${n} が無い`); continue; }
    const self = (where.match(/(\d{4})-/) || [])[1];
    if (adrRef(other.fm[back]) !== self) errors.push(`${where}: ${key}: ADR-${n} なのに、ADR-${n} の ${back} がこの ADR（ADR-${self}）を指していない`);
    if (want && status !== want) errors.push(`${where}: superseded_by があるなら status は「置き換え」`);
  }
  if (status === '置き換え' && !adrRef(fm.superseded_by)) errors.push(`${where}: status が「置き換え」なら superseded_by: ADR-NNNN を書く`);
  if (early || !KINDS.adr.status.includes(status)) return errors;
  // 置き換え・廃止の ADR は昔の記録。書き換えてはいけないので、あとで足した形（要約・reversibility など）は求めない
  if (RETIRED.includes(status)) return errors;
  // 古い形のまま採用・却下した ADR も同じ（直せないので）。置き換えるときに新しい形の ADR を書く
  if (isLegacyAdr(fm, status)) return errors;
  if (!REVERSIBILITY.includes(fm.reversibility)) errors.push(`${where}: reversibility は ${REVERSIBILITY.join('・')} のどちらか`);
  if (!CONFIDENCE.includes(fm.confidence)) errors.push(`${where}: confidence は ${CONFIDENCE.join('・')} のどれか`);
  const y = section(text, '要約');
  if (!(y.includes('を選び') && y.includes('受け入れる'))) errors.push(`${where}: 要約は Y 文で（「〜を選び、〜は選ばなかった。〜のためで、〜は受け入れる。」）`);
  if (!/^- /m.test(section(text, '決め手'))) errors.push(`${where}: 決め手を「- 」の箇条書きで1つ以上`);
  for (const sub of subsections(section(text, '検討した案'))) {
    const name = sub.split('\n')[0].trim();
    if (!sub.includes('よい点') || !sub.includes('悪い点')) errors.push(`${where}: 案「${name}」に よい点 と 悪い点 を書く`);
  }
  if (status === '採用') {
    if (!DATE.test(fm.review_by || '')) errors.push(`${where}: 採用した ADR には review_by（見直す日 YYYY-MM-DD）を書く`);
    const eb = (fm.enforced_by || '').trim();
    if (!eb) errors.push(`${where}: 採用した ADR には enforced_by（守らせるテスト・検査のファイル、無ければ「なし（理由）」）を書く`);
    else if (!/^なし[（(].+[）)]$/.test(eb)) {
      for (const p of eb.split(/[,、]/).map((s) => s.trim()).filter(Boolean)) if (!existsSync(join(root, p))) errors.push(`${where}: enforced_by の ${p} が無い`);
    }
  }
  return errors;
}

export function checkFile(kind, name, text, now = today(), root = '.', all = new Map()) {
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
  const status = statusOf(fm);
  if (!k.status.includes(status)) errors.push(`${where}: status は ${k.status.join('・')} のどれか（いま「${fm.status || ''}」）`);
  const hs = headingsOf(text);
  let last = -1;
  const retired = kind === 'adr' && RETIRED.includes(status);
  const legacy = kind === 'adr' && isLegacyAdr(fm, status);
  if (legacy) notices.push(`${where}: 古い形（reversibility などが無い）の ADR。変えるときは新しい形の ADR で置き換える`);
  const oldDesign = kind === 'design' && !(Number(fm.template) >= 2);
  if (oldDesign && DESIGN_V2_HEADINGS.some((h) => !hs.includes(h))) notices.push(`${where}: 前のひな形のドック。「用語」「境界」「受け入れ条件」を足して template: 2 にすると、テストとのつながりを Design doc が見られる`);
  const law = lawRequired(kind, fm, status);
  if (kind === 'design' && !law && !hs.includes(LAW_HEADING)) notices.push(`${where}: 「## ${LAW_HEADING}」が無い前のひな形のドック。足して template: 3 にすると、法令との食い違いを Design doc が見られる（法令を優先する決まり）`);
  for (const h of retired ? [] : k.headings.filter((h) => (h !== LAW_HEADING || law) && (!legacy || !NEW_ONLY_HEADINGS.includes(h)) && (!oldDesign || hs.includes(h) || !DESIGN_V2_HEADINGS.includes(h)))) {
    const i = hs.indexOf(h);
    if (i < 0) errors.push(`${where}: 見出し「## ${h}」が無い（当てはまらなければ見出しは残して「なし（理由）」と書く）`);
    else if (i < last) errors.push(`${where}: 見出し「## ${h}」の順がひな形とちがう`);
    else last = i;
  }
  if (!k.early.includes(status) && k.status.includes(status)) {
    if (law && hs.includes(LAW_HEADING)) errors.push(...lawErrors(where, section(text, LAW_HEADING)));
    const left = (text.match(/<!-- 書く:/g) || []).length;
    if (left) errors.push(`${where}: 状態が「${status}」なのに「書く:」の注が ${left} 個残っている（書いて消す）`);
    if (subsections(section(text, k.options)).length < 2) errors.push(`${where}: 「${k.options}」に ### の案が2つ以上ない（選んだ案とほかの案）`);
    // 置き換え・廃止の ADR は昔の記録で書き換えられない（本文を足すと「書き換え」で落ちる）ので、出典の URL は求めない（2026-12-16 teigaku-hyoka ADR-0009）
    if (!retired && !/https?:\/\//.test(section(text, '出典'))) errors.push(`${where}: 「出典」に URL が無い`);
    if (/<[^>\n]*(?:YYYY|システム・機能の名前|書いた人|選んだ案|ほかの案|案1|案2|戻しやすい か|高 か|守らせるテスト)[^>\n]*>/.test(text) || ['<言葉>', '<意味（1行）>', '<法令名', '<条文', '<`codeName`>', 'AC-<名前>', '<はじめの状態>', '<すること>', '<そうなる>'].some((w) => text.replace(/<!--[\s\S]*?-->/g, '').includes(w))) errors.push(`${where}: ひな形の <…> が残っている`);
  }
  if (kind === 'design' && !k.early.includes(status) && k.status.includes(status)) {
    const rows = !hs.includes('用語') ? ['（古いドック）'] : section(text, '用語').split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1);
    if (!rows.length) errors.push(`${where}: 「用語」の表に言葉が1つも無い`);
    const acs = subsections(section(text, '受け入れ条件'));
    if (hs.includes('受け入れ条件') && !acs.length || acs.some((a) => !/^AC-[A-Za-z0-9-]+/.test(a))) errors.push(`${where}: 「受け入れ条件」は「### AC-<名前>-<番号>：<題>」の見出しで書く`);
    for (const a of acs) {
      const id = a.split(/[：:\s]/)[0];
      if (!['前提', 'もし', 'ならば'].every((w) => new RegExp(`^- ${w}`, 'm').test(a))) errors.push(`${where}: ${id} に「- 前提」「- もし」「- ならば」の3行が無い`);
    }
  }
  if (kind === 'adr') errors.push(...checkAdr(root, where, text, fm, status, all));
  if (k.done.includes(status) && DATE.test(fm.review_by || '') && fm.review_by < now) notices.push(`${where}: 見直す日 ${fm.review_by} を過ぎた（当たった・外れたを「${kind === 'adr' ? '見直しの記録' : '変更の記録'}」に書き、次の見直す日を入れる）`);
  return { errors, notices };
}

const readAll = (root, kind) => new Map(files(root, kind).map((f) => {
  const text = readFileSync(join(root, KINDS[kind].dir, f), 'utf8');
  return [(f.match(/^(\d{4})-/) || [])[1] || f, { f, text, fm: frontMatter(text) || {} }];
}));

export function check(root, now = today()) {
  const errors = [];
  const notices = [];
  for (const kind of Object.keys(KINDS)) {
    const all = kind === 'adr' ? readAll(root, kind) : new Map();
    const seen = new Map();
    for (const f of files(root, kind)) {
      const r = checkFile(kind, f, readFileSync(join(root, KINDS[kind].dir, f), 'utf8'), now, root, all);
      errors.push(...r.errors);
      notices.push(...r.notices);
      const n = (f.match(/^(\d{4})-/) || [])[1];
      if (n && seen.has(n)) errors.push(`${KINDS[kind].dir}: 番号 ${n} が重なっている（${seen.get(n)} と ${f}。後から足した方を次の空き番号に）`);
      else if (n) seen.set(n, f);
    }
  }
  if (files(root, 'adr').length) {
    const p = join(root, 'docs/decisions/README.md');
    const want = indexText(root);
    if (!existsSync(p) || readFileSync(p, 'utf8') !== want) errors.push('docs/decisions/README.md（ADR の一覧）が古い。node <shared-workflows>/scripts/design-doc.mjs index <フォルダ> で作り直す');
  }
  return { errors, notices };
}

// ---- PR の段階（比べる元 base と、いまの作業の木） ----
// フック（pre-push）から呼ばれると GIT_DIR などが入っていて、-C で別の場所を指しても呼び出し元のリポジトリを触ってしまう（incidents/2026-12-25-hook-git-env.md）。git へ渡す環境から外す
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|COMMON_DIR|PREFIX)$/.test(k)));
const git = (root, args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: cleanEnv() });
const atBase = (root, base, path) => { try { return execFileSync('git', ['-C', root, 'show', `${base}:${path}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], env: cleanEnv() }); } catch { return null; } };
// 比べる元からいまの作業の木まで（まだ commit していない変更も入れる。git diff <base> は作業の木と比べる）
export function changedFiles(root, base) {
  const mb = git(root, ['merge-base', base, 'HEAD']).trim();
  const tracked = git(root, ['diff', '--name-status', '--no-renames', mb]).split('\n').filter(Boolean).map((l) => {
    const [st, f] = l.split('\t');
    return { st: st[0], f };
  });
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean).map((f) => ({ st: 'A', f }));
  return [...tracked, ...untracked];
}
// 本文の比べ方：status・superseded_by・review_by の行と「見直しの記録」から下を外す
const frozenBody = (text) => text.replace(/^(status|superseded_by|review_by):.*(?:\n|$)/gm, '').replace(/^## 見直しの記録[\s\S]*$/m, '').trim();
const logOf = (text) => ((text.match(/^## 見直しの記録[\s\S]*$/m) || [''])[0]).trim();

export function frozenEdits(root, base, changed, labels = '') {
  const errors = [];
  const typoOk = labels.split(/[,\n]/).map((s) => s.trim()).includes('ADRの誤字直し');
  for (const { st, f } of changed) {
    if (!/^docs\/decisions\/\d{4}-[^/]+\.md$/.test(f) || st === 'A') continue;
    const before = atBase(root, base, f);
    if (!before) continue;
    const bs = statusOf(frontMatter(before));
    if (!FROZEN.includes(bs)) continue;
    if (st === 'D') { errors.push(`${f}: 「${bs}」の ADR を消している（消さずに、新しい ADR で置き換えるか status: 廃止 にする）`); continue; }
    const after = readFileSync(join(root, f), 'utf8');
    const as = statusOf(frontMatter(after));
    if (as === '提案') errors.push(`${f}: 「${bs}」の ADR を「提案」に戻している（新しい ADR を作る）`);
    if (frozenBody(before) !== frozenBody(after) && !typoOk) errors.push(`${f}: 「${bs}」の ADR の本文を書き換えている。変えるなら新しい ADR で置き換える（誤字だけなら PR にラベル「ADRの誤字直し」）`);
    if (!logOf(after).startsWith(logOf(before)) && !typoOk) errors.push(`${f}: 「見直しの記録」は下に足すだけにする（前の行を変えない）`);
  }
  return errors;
}

const depsOf = (text) => {
  try {
    const j = JSON.parse(text);
    return new Set(['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((k) => Object.keys(j[k] || {})));
  } catch { return new Set(); }
};
// 版の日付・コメント・空行だけの変更は、設定を変えたことにしない
const wranglerCore = (text) => (text || '').split('\n').map((l) => l.replace(/\/\/.*$/, '').replace(/#.*$/, '').trim()).filter((l) => l && !/compatibility_date/.test(l)).join('\n');
const cspOf = (text) => ((text || '').match(/Content-Security-Policy:.*$/gm) || []).join('\n');
const globRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);

export function triggers(root, base, changed) {
  const conf = existsSync(join(root, 'docs/decisions/triggers.json')) ? JSON.parse(readFileSync(join(root, 'docs/decisions/triggers.json'), 'utf8')) : {};
  const ignore = (conf.ignore || []).map(globRe);
  const extra = (conf.paths || []).map((g) => ({ what: `${g} を変えた（triggers.json）`, test: (f) => globRe(g).test(f) }));
  const hits = [];
  for (const { st, f } of changed) {
    if (ignore.some((re) => re.test(f)) || st === 'D') continue;
    for (const t of [...TRIGGERS, ...extra]) {
      if (!t.test(f, st)) continue;
      const before = atBase(root, base, f);
      const after = readFileSync(join(root, f), 'utf8');
      if (t.deep === 'deps') {
        const old = depsOf(before || '{}');
        const added = [...depsOf(after)].filter((d) => !old.has(d));
        if (!added.length) continue;
        hits.push(`${f}: ${t.what}（${added.join('・')}）`);
      } else if (t.deep === 'wrangler') {
        if (before !== null && wranglerCore(before) === wranglerCore(after)) continue;
        hits.push(`${f}: ${t.what}`);
      } else if (t.deep === 'csp') {
        if (cspOf(before) === cspOf(after)) continue;
        hits.push(`${f}: ${t.what}`);
      } else hits.push(`${f}: ${t.what}`);
      break;
    }
  }
  const adrTouched = changed.some(({ st, f }) => st !== 'D' && /^docs\/decisions\/\d{4}-.+\.md$/.test(f));
  return { hits, adrTouched };
}

// 古い形を許すのは、比べる元ですでに採用・却下だった ADR だけ。新しく足す・この PR で採用にする ADR は新しい形で書く
export function legacyAdds(root, base, changed) {
  const errors = [];
  for (const { st, f } of changed) {
    if (st === 'D' || !/^docs\/decisions\/\d{4}-[^/]+\.md$/.test(f)) continue;
    const fm = frontMatter(readFileSync(join(root, f), 'utf8'));
    if (!isLegacyAdr(fm, statusOf(fm))) continue;
    const before = st === 'A' ? null : atBase(root, base, f);
    if (before && FROZEN.includes(statusOf(frontMatter(before)))) continue;
    errors.push(`${f}: 新しく足す・採用する ADR は新しい形で書く（reversibility・confidence・要約など。ひな形は template/docs/decisions/TEMPLATE.md）`);
  }
  return errors;
}

export function prCheck(root, base, { body = '', labels = '', mode = 'fail', now = today() } = {}) {
  const { errors, notices } = check(root, now);
  const changed = changedFiles(root, base);
  errors.push(...frozenEdits(root, base, changed, labels));
  errors.push(...legacyAdds(root, base, changed));
  const { hits, adrTouched } = triggers(root, base, changed);
  const waiver = (body.match(/^\s*ADR不要[:：][ \t]*(\S.{3,})$/m) || [])[1];
  if (hits.length && !adrTouched) {
    const msg = `ADR が要る変更なのに、docs/decisions/ に ADR を足していない：\n  - ${hits.join('\n  - ')}\n  ADR を足す（node <shared-workflows>/scripts/design-doc.mjs adr . "<題>" <名前>）か、要らなければ PR の本文に「ADR不要: <理由>」の1行を書く`;
    if (waiver) notices.push(`ADR不要の理由：${waiver.trim()}（変更：${hits.join(' / ')}）`);
    else if (mode === 'warn') notices.push(msg);
    else errors.push(msg);
  }
  return { errors, notices, hits };
}

// ---- 自己テスト ----
function selfTest() {
  const fail = [];
  const ok = (cond, msg) => { if (!cond) fail.push(msg); };
  for (const [kind, k] of Object.entries(KINDS)) {
    const hs = headingsOf(readFileSync(k.template, 'utf8'));
    ok(JSON.stringify(hs) === JSON.stringify(k.headings), `${kind} のひな形の見出しが一覧とちがう: ${hs.join('・')}`);
  }
  const LAW_OK = '## 関係する法令\n\n| 法令 | 条文・要点 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 民法 129AC0000000089 | 第166条 | なし | https://laws.e-gov.go.jp/law/129AC0000000089・2026-12-15 |\n\n';
  const fillAdr = (text, extra = {}) => {
    let t = text.replace(/<!-- 書く:[\s\S]*?-->/g, '').replace(/^# <決めたことを短く[^\n]*$/m, '# 題');
    const fm = { status: '採用', reversibility: '戻しにくい', confidence: '中', review_by: '2099-01-01', enforced_by: 'なし（試し）', ...extra };
    for (const [key, v] of Object.entries(fm)) t = t.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${v}`);
    return t.replace('## 要約\n', '## 要約\n\n小さな会社で、保存の置き場に困り、D1 を選び、KV は選ばなかった。無料で SQL が使えるためで、移しにくさは受け入れる。\n')
      .replace('## 決め手\n', '## 決め手\n\n- 無料枠\n')
      .replace('### <案1>\n', '### D1\n\n- よい点：SQL\n- 悪い点：移しにくい\n')
      .replace('### <案2>\n', '### KV\n\n- よい点：速い\n- 悪い点：検索できない\n')
      .replace('## 出典\n', '## 出典\n\n- https://adr.github.io/madr/\n')
      .replace(/## 関係する法令\n[\s\S]*?(?=## 決め手)/, LAW_OK);
  };
  const root = mkdtempSync(join(tmpdir(), 'design-doc-'));
  try {
    // デザインドック
    const p = create(root, 'design', 'login-by-mail', 'メールでログイン');
    ok(p.endsWith('docs/design/0001-login-by-mail.md'), `番号の振り方: ${p}`);
    ok(check(root).errors.length === 0, `作ったばかりの下書きは通る: ${check(root).errors.join(' / ')}`);
    let text = readFileSync(p, 'utf8');
    writeFileSync(p, text.replace('status: 下書き', 'status: 承認'));
    ok(check(root).errors.some((e) => e.includes('書く:')), '承認で注が残っていたら落ちる');
    text = text.replace('status: 下書き', 'status: 完了').replace(/<!-- 書く:[\s\S]*?-->/g, '本文')
      .replace(/<[^>\n]*(?:YYYY|書いた人|選んだ案|ほかの案|言葉|意味（|codeName|名前>|題>|はじめの状態|すること|そうなる)[^>\n]*>/g, 'x').replace('review_by: x', 'review_by: 2000-01-01').replace('### AC-x-1', '### AC-T-1')
      .replace('## 出典\n', '## 出典\n\n- https://www.industrialempathy.com/posts/design-docs-at-google/\n')
      .replace(/## 関係する法令\n[\s\S]*?(?=## 目標\n)/, LAW_OK);
    writeFileSync(p, text);
    let r = check(root);
    ok(r.errors.length === 0, `埋めたら通る: ${r.errors.join(' / ')}`);
    ok(r.notices.some((n) => n.includes('見直す日')), '見直す日を過ぎたら知らせる');
    // 法令を優先する決まり（関係する法令の欄）
    const lawBad = (law, want, msg) => { writeFileSync(p, text.replace(LAW_OK, law)); ok(check(root).errors.some((e) => e.includes(want)), msg); };
    lawBad('## 関係する法令\n\n', '空', '関係する法令が空なら落ちる');
    lawBad('## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 民法 | 第166条 | なし | 見た |\n\n', 'URL', '出典に URL が無ければ落ちる');
    lawBad('## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 取適法 | 第7条 | あり→直す | https://laws.e-gov.go.jp/law/x |\n\n', 'どう直したか', 'ぶつかる（あり）のに対応が薄ければ落ちる');
    lawBad('## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 民法 | 第166条 | たぶん | https://laws.e-gov.go.jp/law/x |\n\n', '「なし」か「あり', 'ぶつかりが なし／あり でなければ落ちる');
    lawBad('## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| <法令名と法令ID> | <条文と要点> | なし | https://laws.e-gov.go.jp/law/x |\n\n', '<…>', 'ひな形の <法令名…> が残っていれば落ちる');
    writeFileSync(p, text.replace(LAW_OK, '## 関係する法令\n\nなし（社内の作業メモで、お客様の情報も契約も扱わない）\n\n'));
    ok(check(root).errors.length === 0, `「なし（理由）」は通る: ${check(root).errors.join(' / ')}`);
    writeFileSync(p, text.replace(LAW_OK, '## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 取適法 | 第7条（保存は発注側） | あり→保存の義務は発注した会社側で、このサービスは受け取る側。90日削除は変えない | https://laws.e-gov.go.jp/law/x |\n\n'));
    ok(check(root).errors.length === 0, `ぶつかりを調べて書いた「あり→…」は通る: ${check(root).errors.join(' / ')}`);
    writeFileSync(p, text.replace(LAW_OK, '').replace('template: 3', 'template: 2'));
    r = check(root);
    ok(r.errors.length === 0 && r.notices.some((n) => n.includes('関係する法令')), `前のひな形（template: 2）は法令の欄が無くても知らせだけ: ${r.errors.join(' / ')}`);
    writeFileSync(p, text.replace(LAW_OK, ''));
    ok(check(root).errors.some((e) => e.includes('「## 関係する法令」')), '新しいドック（template: 3）で見出しが無ければ落ちる');
    writeFileSync(p, text.replace('## 目標にしないこと\n', ''));
    ok(check(root).errors.some((e) => e.includes('目標にしないこと')), '見出しが抜けたら落ちる');
    writeFileSync(p, text.replace(/### 案B：x\n/, ''));
    ok(check(root).errors.some((e) => e.includes('2つ以上')), 'ほかの案が無ければ落ちる');
    writeFileSync(p, text.replace('- もし x\n', ''));
    ok(check(root).errors.some((e) => e.includes('「- もし」')), '受け入れ条件の「もし」が無ければ落ちる');
    writeFileSync(p, text.replace(/\| x \| x \| x \|\n/, ''));
    ok(check(root).errors.some((e) => e.includes('用語')), '用語表が空なら落ちる');
    const oldDoc = text.replace(/^template: .*\n/m, '').replace(/## 用語[\s\S]*?(?=## 設計)/, '');
    writeFileSync(p, oldDoc);
    r = check(root);
    ok(r.errors.length === 0 && r.notices.some((n) => n.includes('受け入れ条件')), `前に作ったドックは新しい見出しが無くても知らせだけ: ${r.errors.join(' / ')}`);
    writeFileSync(p, text.replace('## 用語\n', ''));
    ok(check(root).errors.some((e) => e.includes('「## 用語」')), '新しいドックで用語の見出しが無ければ落ちる');
    writeFileSync(p, text);
    // ADR：作る・一覧
    const a1 = create(root, 'adr', 'use-d1', 'DB は D1 を使う');
    ok(a1.endsWith('docs/decisions/0001-use-d1.md'), `ADR の番号: ${a1}`);
    ok(readFileSync(join(root, 'docs/decisions/README.md'), 'utf8').includes('[ADR-0001](0001-use-d1.md) | DB は D1 を使う | 提案'), '作ると一覧に載る');
    ok(check(root).errors.length === 0, `作ったばかりの提案は通る: ${check(root).errors.join(' / ')}`);
    const raw = readFileSync(a1, 'utf8');
    writeFileSync(a1, fillAdr(raw));
    ok(check(root).errors.some((e) => e.includes('一覧')), '一覧が古いと落ちる');
    writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    r = check(root);
    ok(r.errors.length === 0, `埋めた ADR は通る: ${r.errors.join(' / ')}`);
    {
      const withDate = (d, law) => { let t = fillAdr(raw).replace(/^date:.*$/m, `date: ${d}`); if (law !== undefined) t = t.replace(LAW_OK, law); return t; };
      writeFileSync(a1, withDate('2026-12-16', '')); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      ok(check(root).errors.some((e) => e.includes('「## 関係する法令」')), 'LAW_FROM 以後の ADR で法令の見出しが無ければ落ちる');
      writeFileSync(a1, withDate('2026-12-15', '')); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      ok(!check(root).errors.some((e) => e.includes('関係する法令')), 'LAW_FROM より前の日付の ADR には法令の欄を求めない');
      writeFileSync(a1, withDate('2026-12-16', '## 関係する法令\n\n| 法令 | 条文 | ぶつかり | 出典 |\n| --- | --- | --- | --- |\n| 取適法 | 第7条 | あり→直す | https://laws.e-gov.go.jp/law/x |\n\n')); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      ok(check(root).errors.some((e) => e.includes('どう直したか')), 'ADR でもぶつかりの対応が薄ければ落ちる');
      writeFileSync(a1, fillAdr(raw)); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    }
    const bad = (t, want, msg) => { writeFileSync(a1, t); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root)); ok(check(root).errors.some((e) => e.includes(want)), msg); };
    bad(fillAdr(raw).replace('を選び', 'にして'), 'Y 文', '要約が Y 文でなければ落ちる');
    bad(fillAdr(raw).replace('- 悪い点：検索できない\n', ''), '悪い点', '案に悪い点が無ければ落ちる');
    bad(fillAdr(raw, { reversibility: 'たぶん' }), 'reversibility', '取り消しやすさの値');
    bad(fillAdr(raw, { review_by: '' }), 'review_by', '採用で見直す日が無い');
    bad(fillAdr(raw, { enforced_by: 'test/nai.test.js' }), 'enforced_by の test/nai.test.js', '守らせるファイルが無い');
    bad(fillAdr(raw, { supersedes: 'ADR-0009' }), 'ADR-0009 が無い', '置き換え元が無い');
    writeFileSync(a1, fillAdr(raw));
    // 置き換えのつながり
    const a2 = create(root, 'adr', 'use-kv', 'KV にする');
    writeFileSync(a2, fillAdr(readFileSync(a2, 'utf8'), { supersedes: 'ADR-0001' }));
    writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    ok(check(root).errors.some((e) => e.includes('superseded_by がこの ADR')), '片側だけのつながりは落ちる');
    writeFileSync(a1, fillAdr(raw, { status: '置き換え', superseded_by: 'ADR-0002' }));
    writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    r = check(root);
    ok(r.errors.length === 0, `両側つながれば通る: ${r.errors.join(' / ')}`);
    // 置き換えた昔の ADR は、出典に URL が無くても落ちない（書き換えられないため。2026-12-16）
    writeFileSync(a1, fillAdr(raw, { status: '置き換え', superseded_by: 'ADR-0002' }).replace(/## 出典\n[\s\S]*?(?=\n## |$)/, '## 出典\n\n- 昔の記録（URL なし）\n'));
    ok(!check(root).errors.some((e) => e.includes('「出典」に URL')), '置き換え済みの ADR に出典の URL を求めている');
    writeFileSync(a1, fillAdr(raw, { status: '置き換え', superseded_by: 'ADR-0002' }));
    ok(readFileSync(join(root, 'docs/decisions/README.md'), 'utf8').includes('置き換え（→ ADR-0002）'), '一覧に置き換え先が出る');
    // 番号の重なり
    writeFileSync(join(root, 'docs/decisions/0001-dup.md'), raw);
    ok(check(root).errors.some((e) => e.includes('重なっている')), '番号が重なったら落ちる');
    rmSync(join(root, 'docs/decisions/0001-dup.md'));
    let threw = false;
    try { create(root, 'design', 'Login_Mail'); } catch { threw = true; }
    ok(threw, '英小文字でない名前は断る');
    // フックの GIT_DIR・GIT_WORK_TREE を git へ渡さない（呼び出し元のリポジトリを汚さない）
    { const keep = { d: process.env.GIT_DIR, w: process.env.GIT_WORK_TREE }; process.env.GIT_DIR = '/nonexistent/.git'; process.env.GIT_WORK_TREE = '/nonexistent'; const e = cleanEnv(); ok(!('GIT_DIR' in e) && !('GIT_WORK_TREE' in e), 'git へ渡す環境に GIT_DIR・GIT_WORK_TREE を入れない'); for (const [k, v] of [['GIT_DIR', keep.d], ['GIT_WORK_TREE', keep.w]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }

    // PR の段階：git で base を作る
    const g = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', env: cleanEnv() });
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't');
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { a: '1' } }));
    writeFileSync(join(root, 'wrangler.jsonc'), '{\n  "name": "x",\n  "compatibility_date": "2026-01-01"\n}\n');
    g('add', '-A'); g('commit', '-qm', 'base');
    const pr = (o = {}) => prCheck(root, 'main', o);
    ok(pr().errors.length === 0, `変更なしは通る: ${pr().errors.join(' / ')}`);
    // 採用した ADR の書き換え（0002 は採用）
    const a2text = readFileSync(a2, 'utf8');
    writeFileSync(a2, a2text.replace('- 無料枠', '- 速さ'));
    ok(pr().errors.some((e) => e.includes('本文を書き換えている')), '採用した ADR の本文の書き換えは落ちる');
    ok(!pr({ labels: 'ADRの誤字直し' }).errors.some((e) => e.includes('本文を書き換えている')), 'ラベル「ADRの誤字直し」なら通す');
    writeFileSync(a2, a2text.replace('review_by: 2099-01-01', 'review_by: 2100-01-01') + '| 2099-01-01 | 見た |\n');
    writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    ok(pr().errors.length === 0, `見直す日と見直しの記録への追記は通る: ${pr().errors.join(' / ')}`);
    writeFileSync(a2, a2text);
    writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    rmSync(a2);
    ok(pr().errors.some((e) => e.includes('消している')), '採用した ADR を消すと落ちる');
    writeFileSync(a2, a2text);
    // 置き換え：古い ADR に status と superseded_by の行を足すだけなら書き換えではない（行がもとから無くても）。
    // 古い形のまま（要約などが無い）でも、置き換えの ADR は形の検査に落ちない
    {
      const oldText = a2text.replace(/^superseded_by:.*\n/m, '').replace(/^## 要約[\s\S]*?(?=^## )/m, '');
      writeFileSync(a2, oldText); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      g('add', '-A'); g('commit', '-qm', 'old-form adr');
      const a9 = join(root, 'docs/decisions/0009-new.md');
      writeFileSync(a9, fillAdr(raw, { supersedes: 'ADR-0002' }));
      writeFileSync(a2, oldText.replace(/^status:.*$/m, 'status: 置き換え\nsuperseded_by: ADR-0009'));
      writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      const r = pr();
      ok(!r.errors.some((e) => e.includes('本文を書き換えている')), `置き換えの行を足すのは書き換えではない: ${r.errors.join(' / ')}`);
      ok(!r.errors.some((e) => e.includes('0002') && e.includes('要約')), `置き換えの古い ADR に新しい形を求めない: ${r.errors.join(' / ')}`);
      writeFileSync(a2, oldText.replace(/^status:.*$/m, 'status: 置き換え\nsuperseded_by: ADR-0009').replace('- 無料枠', '- 速さ'));
      ok(pr().errors.some((e) => e.includes('本文を書き換えている')), '置き換えと一緒に本文も変えると落ちる');
      rmSync(a9); writeFileSync(a2, a2text); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      g('add', '-A'); g('commit', '-qm', 'restore');
    }
    // #807 より前の形のまま採用した ADR（reversibility などが無い）は、ほかの ADR の PR を止めない。
    // ただし新しく足す ADR を古い形で書くのは落とす（incidents/2026-12-09-adr-format-locks-old-adrs.md の続き）
    {
      const legacy = a2text.replace(/^(reversibility|confidence|review_by|enforced_by):.*\n/gm, '')
        .replace(/^## 要約[\s\S]*?(?=^## )/m, '').replace(/^## 見直しの記録[\s\S]*$/m, '');
      writeFileSync(a2, legacy); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      g('add', '-A'); g('commit', '-qm', 'legacy adr');
      ok(check(root).errors.length === 0, `古い形の採用済み ADR は check で落ちない: ${check(root).errors.join(' / ')}`);
      ok(check(root).notices.some((n) => n.includes('古い形')), '古い形の ADR は知らせに出る');
      const a8 = create(root, 'adr', 'other', 'ほかの決めごと');
      writeFileSync(a8, fillAdr(raw, {}));
      writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      ok(pr().errors.length === 0, `古い形の ADR があっても、新しい ADR の PR は通る: ${pr().errors.join(' / ')}`);
      writeFileSync(a8, legacy);
      writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      ok(pr().errors.some((e) => e.includes('0008') && e.includes('新しい形')) || pr().errors.some((e) => e.includes('other') && e.includes('新しい形')), `新しく足す ADR を古い形で書くと落ちる: ${pr().errors.join(' / ')}`);
      rmSync(a8); writeFileSync(a2, a2text); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
      g('add', '-A'); g('commit', '-qm', 'restore2');
    }
    // ADR が要る変更
    writeFileSync(join(root, 'wrangler.jsonc'), '{\n  "name": "x",\n  "compatibility_date": "2026-06-01" // 上げた\n}\n');
    ok(pr().hits.length === 0, '版の日付だけの変更は ADR 不要');
    writeFileSync(join(root, 'wrangler.jsonc'), '{\n  "name": "x",\n  "compatibility_date": "2026-01-01",\n  "r2_buckets": []\n}\n');
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { a: '2', b: '1' } }));
    r = pr();
    ok(r.hits.length === 2 && r.errors.some((e) => e.includes('ADR が要る')), `部品と依存の追加は ADR が要る: ${r.hits.join(' / ')}`);
    ok(pr({ mode: 'warn' }).errors.length === 0, 'warn なら知らせだけ');
    ok(pr({ body: 'なにか\nADR不要: 試しの依存で、すぐ外す\n' }).errors.length === 0, '「ADR不要: 理由」で通す');
    ok(pr({ body: 'ADR不要:\n' }).errors.some((e) => e.includes('ADR が要る')), '理由の無い ADR不要 は通さない');
    const a3 = create(root, 'adr', 'use-r2', 'R2 を使う');
    ok(pr().errors.length === 0, `ADR を足せば通る: ${pr().errors.join(' / ')}`);
    rmSync(a3); writeFileSync(join(root, 'docs/decisions/README.md'), indexText(root));
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { a: '3' } }));
    writeFileSync(join(root, 'wrangler.jsonc'), '{\n  "name": "x",\n  "compatibility_date": "2026-01-01"\n}\n');
    ok(pr().hits.length === 0, '依存の版を上げるだけなら ADR 不要');
    mkdirSync(join(root, 'migrations'));
    writeFileSync(join(root, 'migrations/0002_add.sql'), 'create table t(x);');
    ok(pr().hits.some((h) => h.includes('DB の形')), 'migrations を足したら ADR が要る');
    writeFileSync(join(root, 'docs/decisions/triggers.json'), JSON.stringify({ ignore: ['migrations/**'], paths: ['src/billing/**'] }));
    mkdirSync(join(root, 'src/billing'), { recursive: true });
    writeFileSync(join(root, 'src/billing/x.js'), '');
    r = pr();
    ok(!r.hits.some((h) => h.includes('DB の形')) && r.hits.some((h) => h.includes('src/billing')), `triggers.json の ignore と paths: ${r.hits.join(' / ')}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  if (fail.length) {
    console.error(fail.map((f) => `::error::design-doc 自己テスト: ${f}`).join('\n'));
    process.exit(1);
  }
  console.log('design-doc: 自己テスト OK');
}

const report = ({ errors, notices }, okMsg) => {
  for (const n of notices) console.log(`::notice::${n.replace(/\n/g, '%0A')}`);
  if (errors.length) {
    console.error(errors.map((e) => `::error::${e.replace(/\n/g, '%0A')}`).join('\n'));
    console.error('直し方: shared-workflows の routines/dev-flow.md');
    process.exit(1);
  }
  console.log(okMsg);
};

const [cmd, ...args] = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (cmd === '--self-test') selfTest();
  else if (cmd === 'new' && args.length >= 2) console.log(create(args[0], 'design', args[1], args[2]));
  else if (cmd === 'adr' && args.length >= 2) {
    if (!args[2]) { console.error('ADR の名前（英小文字-ハイフン）を3つめに渡す。例: node scripts/design-doc.mjs adr . "DB は D1 を使う" use-d1'); process.exit(2); }
    console.log(create(args[0], 'adr', args[2], args[1]));
  } else if (cmd === 'index' && args.length >= 1) {
    writeFileSync(join(args[0], 'docs/decisions/README.md'), indexText(args[0]));
    console.log('docs/decisions/README.md を作り直した');
  } else if (cmd === 'check' && args.length >= 1) {
    report(check(args[0]), `design-doc: 形は OK（デザインドック ${files(args[0], 'design').length}・ADR ${files(args[0], 'adr').length}）`);
  } else if (cmd === 'pr' && args.length >= 1 && opt('--base')) {
    const r = prCheck(args[0], opt('--base'), { body: process.env.PR_BODY || '', labels: process.env.PR_LABELS || '', mode: opt('--mode', 'fail') });
    report(r, `design-doc: PR の検査 OK（ADR が要る変更 ${r.hits.length} 件）`);
  } else {
    console.error('使い方: node scripts/design-doc.mjs new|adr|index|check|pr <フォルダ> … / --self-test（先頭のコメント）');
    process.exit(2);
  }
}
