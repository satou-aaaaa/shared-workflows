// ゲームの共通部品 game-core（template/core/core.js）を、ブラウザなしで確かめる（check.sh と CI の Lint が呼ぶ。Claude は使わない）。
// 見ること: 版の行がある・外へ通信しない・</script> と HTML のコメントが無い（写しの区切りを取りちがえない）・写しを2回かけても同じ・
//          esc が属性に入れてよい形にする・num が配列や true を数にしない（#410）・日付の計算・連続日数・
//          「動きを減らす」のとき震わせない・お知らせを読み上げにも届ける。
// 吹き出し（Core.coach）の画面の動きは、各ゲームの qa/run.mjs が template/qa/core-check.mjs で確かめる。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const errors = [];
const ok = (name, cond) => { if (!cond) errors.push(name); };
const SRC = 'template/core/core.js';
const src = readFileSync(SRC, 'utf8');
ok(`${SRC} に「共通部品の版: N」の行がある`, /共通部品の版:\s*\d+/.test(src));
const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
ok(`${SRC} が外へ通信しない`, !/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\bimport\(|EventSource/.test(code));
{
  // 写す部品の行が、ゲームの QA の「一行の式の途中に // のコメントを置いていない」（/;\s*\/\/[^\n]*\}\s*$/）にかからない。
  // 2026-11-27 a11y.html v10 のコメントが「}」で終わり、写した 50 本近くの QA が落ちて配布が止まった（incidents/2026-11-27-template-comment-tripped-game-qa.md）
  const { readdirSync, statSync } = await import('node:fs');
  const walk = (d) => readdirSync(d).flatMap((n) => { const f = `${d}/${n}`; return statSync(f).isDirectory() ? (n === '.github' ? [] : walk(f)) : [f]; });
  const bad = walk('template').filter((f) => /\.(js|html|mjs)$/.test(f) && !f.includes('/qa/')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => /;\s*\/\/[^\n]*\}\s*$/.test(l)).map(([f, i]) => `${f}:${i}`));
  ok(`ひな形の写す部品に「; // …}」で終わる行が無い（ゲームの QA が式の途中のコメントと見て落とす）${bad.length ? '：' + bad.join(', ') : ''}`, bad.length === 0);
}
{
  // index.html に写す部品（core・kiroku・store・screens・a11y・parts）に、ゲームの QA が「入れない言葉」として探す言葉を書かない。
  // 2026-11-27 core のコメントの「必ず」「新しいタブで開く」や kiroku の KEY の行（gitleaks:allow 無し）で、古いゲーム 20 本近くの QA が落ちて配布が止まった
  // （ゲームは「言い方」「🎫・…すると開く」を、ページの outerHTML や index.html 全体で見る。incidents/2026-11-27-template-words-tripped-game-qa.md）
  const { readdirSync, statSync } = await import('node:fs');
  const walk = (d) => readdirSync(d).flatMap((n) => { const f = `${d}/${n}`; return statSync(f).isDirectory() ? walk(f) : [f]; });
  const files = ['template/core', 'template/kiroku', 'template/store', 'template/screens', 'template/a11y', 'template/parts'].flatMap(walk).filter((f) => /\.(js|html)$/.test(f));
  const NG = /で開く|すると開く|🎫|チケット|解放|必ず|絶対|確実に|もうかる|ライフ|スタミナ/;
  const words = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => NG.test(l)).map(([f, i, l]) => `${f}:${i}（${l.match(NG)[0]}）`));
  ok(`写す部品に、ゲームの QA が探す言葉（必ず・絶対・…で開く・🎫 など）が無い${words.length ? '：' + words.join(', ') : ''}`, words.length === 0);
  const keys = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => /(?:\bKEY = |data-keys=)"[a-z0-9-]+-v\d+"/.test(l) && !/gitleaks:allow/.test(l) && !f.includes('a11y')).map(([f, i]) => `${f}:${i}`));
  ok(`写す部品の記録の名前の行に gitleaks:allow がある（ゲームの QA と Secret scan が鍵とまちがえない）${keys.length ? '：' + keys.join(', ') : ''}`, keys.length === 0);
}
{
  // 写す部品に、ゲームの名前・ゲームの URL を書かない（コメントも）。ゲームの QA の「写し元のゲームが残らない」が index.html 全体で
  // しりとり・kotoba・github.io/<ほかのゲーム>/ などを探す。2026-11-30 core のコメントの「しりとり最短」で 4 本の写しの QA が落ちた
  // （incidents/2026-11-30-template-sync-red.md）。きっかけのゲームの名前は incidents/ に書き、部品には書かない
  const { readdirSync, statSync } = await import('node:fs');
  const walk = (d) => readdirSync(d).flatMap((n) => { const f = `${d}/${n}`; return statSync(f).isDirectory() ? walk(f) : [f]; });
  const files = ['template/core', 'template/kiroku', 'template/store', 'template/screens', 'template/a11y', 'template/parts'].flatMap(walk).filter((f) => /\.(js|html)$/.test(f));
  const NAME = /しりとり|shiritori|ことばならべ|kotoba|words\.js|言葉帳|github\.io\//;
  const hits = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => NAME.test(l)).map(([f, i, l]) => `${f}:${i}（${l.match(NAME)[0]}）`));
  ok(`写す部品に、ゲームの名前・URL が無い（写したゲームの QA が「写し元のゲームが残っている」と見て落とす）${hits.length ? '：' + hits.join(', ') : ''}`, hits.length === 0);
}
{
  // Ko-fi のボタンの形（KOFI_CSS）は、字のある要素の後ろに色を敷かない（::before のカップだけ）。字の色はゲームのリンクの色のままなので、
  // 後ろに色を敷くとゲームごとの地で測ったコントラストが変わる。2026-11-30 薄いクリーム色で 4 本が 4.5:1 を割った（incidents/2026-11-30-template-sync-red.md）
  const css = ((src.match(/const KOFI_CSS = ([\s\S]*?);\n/) || [])[1] || '').replace(/\$\{KOFI\}/g, 'KOFI');
  const rules = [...css.matchAll(/([^`{}]+)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
  const tinted = rules.filter(([sel, body]) => !/::(?:before|after)/.test(sel) && /background(?:-color)?:(?!\s*(?:none|transparent)\s*(?:;|$))/.test(body)).map(([sel]) => sel);
  ok(`KOFI_CSS が見つかり、字のある要素の後ろに色を敷かない${tinted.length ? '：' + tinted.join(' / ') : ''}`, rules.length > 0 && tinted.length === 0);
}
ok(`${SRC} に「小江戸ゲーム部」が無い（ゲームにサークル名を出さない。satou さん 2026-11-24。共有のハッシュタグにも入れない）`, !src.includes('小江戸ゲーム部'));
ok(`${SRC} に Math.random が無い（ゲームの QA が「乱数は練習・とことんだけ」を index.html の中の数で見ている）`, !/Math\.random/.test(code));
ok(`${SRC} に </script> が無い（index.html に写すと途中で切れる）`, !/<\/script/i.test(src));
ok(`${SRC} に HTML のコメント（<!-- -->）が無い（写しの区切りを取りちがえる）`, !/<!--|-->/.test(src));
{
  const { CORE, coreBlock } = await import('./sync-template.mjs');
  const page = `<head>\n${coreBlock()}\n<script>x</script>`;
  const again = page.replace(CORE, () => coreBlock());
  ok('写しを2回かけても同じ（区切りを取りちがえない）', again === page && (again.match(/core:end -->/g) || []).length === 1);
}
{
  // 全ゲームを game-core に切り替える（migrateCore）。決まった古い形だけを替え、何度かけても同じ
  const { migrateCore, CORE, coreBlock } = await import('./sync-template.mjs');
  const game = [
    '<head><!-- a11y:begin -->a<!-- a11y:end -->\n<!-- store:begin -->s<!-- store:end -->',
    '<script src="transfer.js" data-game="g" data-keys="g-v1"></script>\n<script src="depth.js"></script>\n</head><body><script>',
    'const FEEDBACK = "https://github.com/satou-aaaaa/g/issues/new?template=feedback.yml";',
    'const num = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0);',
    'const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");',
    'const buzz = (n = 12) => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };',
    'const f = () => `<a href="${FEEDBACK}" target="_blank" rel="noopener">感想を送る</a>`;',
    '<a id="fb2" target="_blank" rel="noopener">感想</a>',
    '</script></body>',
  ].join('\n');
  const m = migrateCore(game);
  const own = m.replace(CORE, '');
  ok('migrateCore：game-core を保存の共通部品のすぐあと（transfer.js・depth.js・</head> の並びの前）に入れる', /<!-- store:end -->\n<!-- core:begin/.test(m) && /<\/script>\n<script src="depth\.js"><\/script>\n<\/head>/.test(m));
  ok('migrateCore：古い num・esc・buzz を Core.* にする', /const num = Core\.num;/.test(own) && /const esc = Core\.esc;/.test(own) && /const buzz = Core\.buzz;/.test(own) && !/Number\.isFinite\(\+v\)/.test(own));
  ok('migrateCore：感想のリンクを Googleフォームへ（data-feedback と bindFeedback を1つ）', (own.match(/data-feedback="fun"/g) || []).length === 2 && (own.match(/Core\.bindFeedback\(/g) || []).length === 1);
  ok('migrateCore：何度かけても同じ', migrateCore(m) === m);
  ok('migrateCore：共通部品のかたまりの中は替えない（同じ形の関数がある）', m.match(CORE)[0] === coreBlock());
  ok('migrateCore：形のちがう関数・head の無いページは触らない', migrateCore('const num = (x) => +x;') === 'const num = (x) => +x;');
  // 2026-11-27 手で写したままの toast・untilNext・buzz・esc・num（説明の // があってもよい）を1行ごと Core.* にする
  const hand = [
    '<head><!-- a11y:begin -->a<!-- a11y:end -->\n</head><body><script>',
    '  function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2000); }',
    'function untilNext() { const n = jstNow(), ms = 864e5 - (n.getTime() % 864e5); return `${Math.floor(ms / 36e5)}時間${Math.floor((ms % 36e5) / 6e4)}分`; }',
    'const buzz = (n = 12) => { try { if (!(window.A11y && A11y.on("calm"))) navigator.vibrate && navigator.vibrate(n); } catch (e) {} };',
    'const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");',
    'const num = (v) => ((typeof v === "number" || typeof v === "string") && Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0); // 数と文字だけ（CodeRabbit）',
    'function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }',
    '</script></body>',
  ].join('\n');
  const h = migrateCore(hand), hown = h.replace(CORE, '');
  ok('migrateCore：手で写した toast・untilNext・buzz・esc・num を Core.* にする（字下げは残す）', /\n  function toast\(t\) \{ Core\.toast\(t\); \}/.test(hown) && /return Core\.untilNext\(\)/.test(hown) && /const buzz = Core\.buzz;/.test(hown) && /const esc = Core\.esc;/.test(hown) && /^const num = Core\.num; \/\/ 共通部品 game-core（配列・true を数にしない #410）$/m.test(hown));
  ok('migrateCore：形のちがう toast（長さのちがうもの）は触らない', hown.includes('setTimeout(() => d.remove(), 1600); }'));
  ok('migrateCore：手で写した小部品の切り替えも、何度かけても同じ', migrateCore(h) === h);
  // 2026-11-27 ゲームの QA が /…/.test(html) で見ている手写しの行は替えない（todofuken-relay の buzz で配布が止まった）
  const { keepQaLines } = await import('./sync-template.mjs');
  const qaSees = 'check("x", /const buzz = \\(n = 12\\) => \\{ if \\(calm\\(\\)\\) return;/.test(html));';
  const buzzOld = '<head></head><script>\nconst buzz = (n = 12) => { if (calm()) return; try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} }; // 振動\n</script>';
  const bm = migrateCore(buzzOld);
  ok('keepQaLines：ゲームの QA が見ている手写しの行は Core.* に替えない（ほかは替える）', keepQaLines(buzzOld, bm, qaSees).includes('if (calm()) return; try') && keepQaLines(buzzOld, bm, '').includes('const buzz = Core.buzz;') && keepQaLines(buzzOld, bm, 'check("y", /esc/.test(html));') === bm);
  ok('Core.screens.route：「戻る」でブラウザが前のスクロール位置を当て直さない（scrollRestoration）', /history\.scrollRestoration = "manual"/.test(coreBlock()));
  // 2026-11-27 Ko-fi 応援の一文とフッターの応援先を Core.kofi・Core.KOFI にする（ことばはゲームのものを残す）
  const kofiPage = ['<head><!-- a11y:begin -->a<!-- a11y:end -->\n</head><body><script>',
    'const footer = () => `<footer><a href="https://ko-fi.com/satouaaaaa" target="_blank" rel="noopener">Ko-fi で応援</a></footer>`;',
    'const r = `${showKofi ? `<p class="note">役に立ったら、<a href="https://ko-fi.com/satouaaaaa" target="_blank" rel="noopener">Ko-fi でコーヒー1杯の応援</a>をもらえると、新しい星座とゲームづくりの励みになります（任意・遊ぶのはずっと無料）。</p>` : ""}`;',
    '</script></body>'].join('\n');
  const kp = migrateCore(kofiPage).replace(CORE, '');
  ok('migrateCore：Ko-fi の一文を Core.kofi（ゲームのことばのまま）、フッターを Core.KOFI にする', kp.includes('${showKofi ? Core.kofi("役に立ったら", "新しい星座とゲームづくり") : ""}') && kp.includes('href="${Core.KOFI}"') && !/ko-fi\.com/.test(kp));
}

{
  // 「戻る」でホームへ（migrateBack）。画面を描く関数の最初に mark、home に route を足す。何度かけても同じ
  const { migrateBack, coreBlock } = await import('./sync-template.mjs');
  const game = [coreBlock(), '<script>', 'function home() {', '  app.innerHTML = `<h1>ホーム</h1>`;', '}', 'function book(x) {', '  if (x) return home();', '  app.innerHTML = `<h1>帳</h1>`;', '}', 'function helper() {', '  return 1;', '}', 'const one = () => { app.innerHTML = "x"; };', '</script>'].join('\n');
  const m = migrateBack(game);
  const own = m.replace(coreBlock(), '');
  ok('migrateBack：home に route と mark("")、画面を描く関数に mark を足す', /function home\(\) \{\n  Core\.screens\.route\(\{\}, home\); Core\.screens\.mark\(""\);/.test(own) && /function book\(x\) \{\n  Core\.screens\.mark\("book"\);/.test(own));
  ok('migrateBack：描かない関数・トップレベルの関数でないものには足さない', !/helper\(\) \{\n  Core/.test(own) && (own.match(/Core\.screens\.mark/g) || []).length === 2);
  ok('migrateBack：何度かけても同じ', migrateBack(m) === m);
  ok('migrateBack：home の無いゲーム・game-core の無いページは触らない', migrateBack(game.replace('function home()', 'function top()')) === game.replace('function home()', 'function top()') && migrateBack('function home() {\n  app.innerHTML = 1;\n}') === 'function home() {\n  app.innerHTML = 1;\n}');
  ok('migrateBack：game-core の中（Core.screens の中身）は触らない', m.includes(coreBlock()));
}

// 小さなにせものの画面（要るところだけ）
function fakeDom({ calm = false, now = Date.parse('2026-11-21T14:00:00Z') } = {}) {
  const made = [];
  const el = (tag) => {
    const e = { tagName: tag, id: '', className: '', textContent: '', style: {}, attrs: {}, children: [], isConnected: true,
      setAttribute(k, v) { this.attrs[k] = String(v); }, remove() { this.isConnected = false; }, appendChild(c) { this.children.push(c); return c; }, prepend(c) { this.children.unshift(c); } };
    made.push(e); return e;
  };
  const body = el('body');
  const document = {
    body, head: el('head'), documentElement: { classList: Object.assign(['a11y-read'].concat(calm ? ['a11y-calm'] : []), { contains: (c) => calm && c === 'a11y-calm' }) }, title: 'テストのゲーム',
    createElement: el, getElementById: (id) => made.find((m) => m.id === id && m.isConnected) || null,
    querySelectorAll: (sel) => (sel === '.toast.core-toast' ? made.filter((m) => m.isConnected && m.className === 'toast core-toast') : []),
  };
  const vib = [];
  const win = { document, URLSearchParams, innerWidth: 390, innerHeight: 844, addEventListener: () => {}, navigator: { vibrate: (n) => vib.push(n), userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }, setTimeout: (f) => { f(); return 1; }, clearTimeout: () => {}, Date: class extends Date { static now() { return now; } } };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(src, win);
  return { Core: win.Core, made, vib };
}

const { Core, made, vib } = fakeDom();
ok('window.Core に版がある', Core && Core.v >= 1);
ok('Core.kofi：一文のあとに丸いカップのボタン（class="note kofi"・応援先・任意の説明。版10）', Core.kofi("役に立ったら", "新しいゲームづくり") === '<p class="note kofi">役に立ったら、応援をもらえると、新しいゲームづくりの励みになります（任意・遊ぶのはずっと無料）。<br><a class="core-kofi" href="https://ko-fi.com/satouaaaaa" target="_blank" rel="noopener">Ko-fi でコーヒー1杯の応援</a></p>' && Core.KOFI === 'https://ko-fi.com/satouaaaaa');
ok('Core.kofi のボタン：結果のボタンとフッターの Ko-fi に丸いカップと 44px の高さを付ける（版10）', /a\.core-kofi,footer a\[href="\$\{KOFI\}"\]\{[^}]*min-height:44px[^}]*border-radius:999px/.test(src) && /::before\{content:"☕"[^}]*border-radius:50%/.test(src));
{
  // 画面の切り替えは、単体の部品 template/screens/screens.js と game-core の中身が同じ（ほかのプロジェクトでも同じ物を使う。2026-11-23）
  const part = (t) => { const m = t.match(/\/\/ screens:begin[^\n]*\n([\s\S]*?)\n\s*\/\/ screens:end/); return m ? m[1] : null; };
  const one = readFileSync('template/screens/screens.js', 'utf8');
  ok('template/screens/screens.js と core.js の screens:begin〜end の中身が同じ（片方だけ直していない）', part(one) !== null && part(one) === part(src));
  const oneCode = one.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  ok('template/screens/screens.js が外へ通信しない・</script> と HTML のコメントが無い', !/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\bimport\(|EventSource/.test(oneCode) && !/<\/script|<!--|-->/i.test(one));
}
ok('Core.screens（画面の切り替え）がある・data-screen の無いページでは画面が無い', Core && Core.screens && typeof Core.screens.go === 'function' && Core.screens.list().length === 0 && Core.screens.now() === '');
ok('esc が & < > " \' を変える（属性の中でも切れない）', Core.esc(`a&b<c>"d'e`) === 'a&amp;b&lt;c&gt;&quot;d&#39;e');
ok('esc が null・数も文字にする', Core.esc(null) === '' && Core.esc(5) === '5');
ok('num が 0 以上の整数だけを返す', Core.num(3.7) === 3 && Core.num('4') === 4 && Core.num(-1) === 0 && Core.num('x') === 0 && Core.num(Infinity) === 0);
ok('num が配列・true・オブジェクト・空の文字を数にしない（#410）', Core.num([5]) === 0 && Core.num(true) === 0 && Core.num({}) === 0 && Core.num('') === 0 && Core.num(null) === 0);
ok('today は日本時間（UTC 14:00 は翌日の 23:00 でなく同じ日の 23:00）', Core.today() === '2026-11-21');
ok('prevDay・nextDay が月と年をまたぐ', Core.prevDay('2026-03-01') === '2026-02-28' && Core.nextDay('2026-12-31') === '2027-01-01' && Core.prevDay('2028-03-01') === '2028-02-29');
ok('md は先頭の0を付けない', Core.md('2026-01-05') === '1/5');
ok('dayNo は初日が1', Core.dayNo('2026-11-17', '2026-11-17') === 1 && Core.dayNo('2026-11-21', '2026-11-17') === 5);
ok('ymAdd が年をまたぐ', Core.ymAdd('2026-12', 1) === '2027-01' && Core.ymAdd('2026-01', -1) === '2025-12');
ok('untilNext が日本時間の0時までを出す（23:00 → 1時間0分）', Core.untilNext() === '1時間0分');
ok('連続：今日まだなら昨日から数える', Core.streak({ '2026-11-20': 1, '2026-11-19': 1, '2026-11-17': 1 }) === 2);
ok('連続：今日も入れる', Core.streak({ '2026-11-21': 1, '2026-11-20': 1 }) === 2);
ok('連続：無い・壊れた記録は0', Core.streak(null) === 0 && Core.streak({}) === 0 && Core.streak('x') === 0);
ok('連続：constructor などの名前を日に数えない', Core.streak(Object.assign(Object.create({ '2026-11-21': 1 }), {})) === 0);
Core.buzz(20);
ok('振動する（動きを減らすでないとき）', vib.length === 1 && vib[0] === 20);
{
  const d = fakeDom({ calm: true });
  d.Core.buzz(20);
  ok('「動きを減らす」のときは震わせない', d.vib.length === 0);
}
Core.toast('保存しました');
const live = made.find((m) => m.id === 'core-live');
ok('お知らせを読み上げにも届ける（role=status の場所に入る）', live && live.attrs.role === 'status' && live.textContent === '保存しました');
ok('お知らせの帯そのものは二重に読ませない（aria-hidden）', made.some((m) => m.className === 'toast core-toast' && m.attrs['aria-hidden'] === 'true'));
Core.saveWarn(true); Core.saveWarn(true);
ok('保存できない帯は1つだけ・role=alert', made.filter((m) => m.id === 'savewarn' && m.isConnected).length === 1 && made.find((m) => m.id === 'savewarn').attrs.role === 'alert');
Core.saveWarn(false);
ok('保存できたら帯を消す', !made.some((m) => m.id === 'savewarn' && m.isConnected));
{
  const u = new URL(Core.feedbackUrl({ game: '震度よみ', ver: 'shd-v12', screen: '練習', q: 't4|m1', kind: 'data' }));
  const g = (k) => u.searchParams.get(k);
  ok('感想フォーム：全ゲームで1つのフォームへ（事前入力の形）', u.origin === 'https://docs.google.com' && u.pathname.endsWith('/viewform') && g('usp') === 'pp_url');
  ok('感想フォーム：種類を押したボタンで選んだ状態にする', g('entry.241861188') === '問題・答え・出典のまちがい' && new URL(Core.feedbackUrl({})).searchParams.get('entry.241861188') === '感想');
  ok('感想フォーム：ゲーム名を入れる', g('entry.443796210') === '震度よみ');
  const info = g('entry.1094269478') || '';
  ok('感想フォーム：付属情報に版・画面・問題・大きさ・ブラウザ・日付・見やすさが入る', /版: shd-v12 \/ 共通部品 core \d/.test(info) && /画面: 練習/.test(info) && /問題: t4\|m1/.test(info) && /390x844/.test(info) && /Safari \/ iOS/.test(info) && /日付: 2026-11-21/.test(info) && /見やすさ: read/.test(info), info);
  ok('感想フォーム：内容（自由記入）は空のまま・名前やメールの欄を作らない', !u.searchParams.has('entry.1894161961') && !/mail|名前/.test(info));
  ok('感想フォーム：機種名や細かい版を入れない', !/iPhone OS 18_0|AppleWebKit|Mobile\/15E148/.test(info));
  // 版14：感想・要望はゲーム名だけ。不具合・まちがいだけ端末の情報を入れ、リンクの下に何が入るかを書く（#549・ADR-0011）
  for (const k of ['fun', 'wish', undefined]) {
    const mi = new URL(Core.feedbackUrl({ game: '震度よみ', ver: 'shd-v12', screen: '練習', q: 't4|m1', kind: k })).searchParams.get('entry.1094269478') || '';
    ok(`感想フォーム：${k || '種類なし'}の付属情報はゲーム名だけ（画面の大きさ・ブラウザ・日付・見やすさ・版・問題を入れない）`, mi === 'ゲーム: 震度よみ');
  }
  ok('感想フォーム：不具合の付属情報には端末の情報が入る', /390x844/.test(new URL(Core.feedbackUrl({ game: 'g', kind: 'bug' })).searchParams.get('entry.1094269478') || ''));
  ok('感想フォーム：不具合・まちがいのリンクの下の一言に、内容・送り先（Google フォーム）・目的・消せることがある', /FB_NOTE = \{\s*bug: "[^"]*調べるため[^"]*画面の大きさ[^"]*Google フォーム[^"]*送る前に消せます[^"]*",\s*data: "[^"]*調べるため[^"]*Google フォーム[^"]*送る前に消せます/.test(src));
  ok('感想フォーム：リンクの下の一言を足す関数と、エラーの帯の一言がある', /function fbNotes\(/.test(src) && /FB_NOTE\.bug/.test(src));
}
ok('Core.coach に start・stop・active がある', ['start', 'stop', 'leave', 'active'].every((k) => typeof Core.coach[k] === 'function'));

{
  // 写した中身（core・store・写すときに足す行）が、ゲームの QA の決まりにかからない（2026-11-22 incidents/2026-11-22-core-text-tripped-game-qa.md）
  //  - jobun-tobatsu など：行の途中の // のあとが ; { } ) で終わるとコードの途中と見る
  //  - funka-level など：写し元の言葉として、相談窓口の短い番号（188 など）を探す
  const { migrateCore } = await import('./sync-template.mjs');
  const added = migrateCore('<head></head><script>\nconst FEEDBACK = "x";\n</script>');
  for (const [f, t] of [['template/core/core.js', src], ['template/store/store.js', readFileSync('template/store/store.js', 'utf8')], ['migrateCore で足す行', added]]) {
    const bad = t.split('\n').map((l) => (l.match(/(?:^|\s)\/\/(?!\S*\.)(.*)$/) || [])[1]).filter((c) => c && /(;|\{|\}\)?|=>\s*\S+\))\s*$/.test(c.trim()));
    ok(`${f}：コメント // のあとを ; { } ) で終えない（${bad.slice(0, 2).join(' | ')}）`, bad.length === 0);
    //  - 多くのゲーム：写し元のゲームの名前（shindo など）が残っていないかを見る。共通部品にはゲームの名前を書かない
    const games = readFileSync('repos.txt', 'utf8').split('\n').filter((l) => /^[a-z]/.test(l)).map((l) => l.split(/\s+/)[0]).filter((n) => n.length > 3 && n !== 'game-core'); // game-core は共通部品の置き場そのもの（名前が部品の名前と同じ）
    const named = games.filter((n) => t.includes(n));
    ok(`${f}：ゲームの名前（repos.txt）を書かない（${named.join('・')}）`, named.length === 0);
    ok(`${f}：相談窓口の番号を書かない（188・189 は長い数の一部でも。110・118・119・171 は単独で）`, !/188|189|(?<!\d)(110|118|119|171)(?!\d)/.test(t));
  }
}
{
  // 枠の無い古い sw.js（FONT_CACHE などがあって写せない）でも、SHELL に transfer-qr.js を足す。2回かけても同じ（2026-11-22 batsu-doko）
  const { withQrShell } = await import('./sync-template.mjs');
  const sw = 'const CACHE = "x-v1";\nconst FONT_CACHE = "x-fonts";\nconst SHELL = ["./", "./index.html", "./transfer.js"];\n';
  const once = withQrShell(sw);
  ok('写せない sw.js にも SHELL に transfer-qr.js を足す・2回かけても同じ', once.includes('"./transfer.js", "./transfer-qr.js"]') && withQrShell(once) === once && once.includes('FONT_CACHE'));
}
// はじめての練習（migrateFirstPlay・migrateFirstQa）：ひな形の形のゲームにだけ足し、2回かけても同じ。QA の前提も替える
{
  const { migrateFirstPlay, migrateFirstQa } = await import('./sync-template.mjs');
  const game = '\nfunction home() {\n  if (!s.tut) openHow();\n}\nfunction practiceMenu() {\n  document.querySelectorAll(".lv button").forEach((b) => (b.onclick = () => startRun("p", +b.dataset.t)));\n}\nfunction startRun(mode, opt) {}\nfunction play() { a = `<div id="choices"></div><div class="verdict"></div><button id="next">`; }\n';
  const once = migrateFirstPlay(game);
  ok('migrateFirstPlay：はじめては firstPlay・練習の入り口の .lv button を押す・吹き出しは #choices と #next', once.includes('if (!s.tut) firstPlay();') && once.includes('document.querySelector(".lv button")') && once.includes('sel: "#choices"') && once.includes('wait: ".verdict"'));
  ok('migrateFirstPlay：2回かけても同じ', migrateFirstPlay(once) === once);
  const other = game.replace('startRun("p"', 'go("p"').replace('if (!s.tut) openHow();', 'if (!s.tut && !$("howto").open) openHow();') + '<button class="main" id="go-d">';
  const tip = migrateFirstPlay(other);
  ok('migrateFirstPlay：練習の入り口が無い形は、ホームのはじめのボタン（#go-d）に吹き出しを1つ・2回かけても同じ', tip.includes('if (!s.tut) firstPlay();') && tip.includes('sel: "#go-d"') && !tip.includes('practiceMenu();\n  const b') && migrateFirstPlay(tip) === tip);
  ok('migrateFirstPlay：はじめに遊び方を開かないゲームには足さない', migrateFirstPlay(other.replace('if (!s.tut && !$("howto").open) openHow();', '')) === other.replace('if (!s.tut && !$("howto").open) openHow();', ''));
  const qa = 'const check = (n, ok) => r.push(ok);\n  check("はじめて開くと遊び方が出る", await p.locator("#howto[open]").count() === 1);\n  await p.click("#howto-ok");\n  if (await q.locator("#howto[open]").count()) await q.click("#howto-ok");\n';
  const q1 = migrateFirstQa(qa);
  const q2 = migrateFirstQa('const check = (n, ok) => r.push(ok);\n  check("はじめて開くと遊び方が出る", await p.evaluate(() => document.getElementById("howto").open));\n  check("初めて開くと遊び方が出る", await p.isVisible("#howto"));\n  const shown = await p.evaluate(() => document.getElementById("howto").open);\n');
  const q3 = 'const check = (n, ok) => r.push(ok);\nconst firstClose = async (q) => {};\n    check("こわれた記録でも画面が出る", await p.evaluate((K) => { localStorage.setItem(K, JSON.stringify({ v: 1 })); }));\n    check(`枠`, await pu.evaluate(() => document.activeElement && document.activeElement.id === "howto-ok"));\n    const x = await q.evaluate(() => { const d = document.getElementById("howto"); d.dispatchEvent(new Event("cancel")); });\n';
  const q4 = migrateFirstQa(q3);
  ok('migrateFirstQa：前に写したゲームにも、あとから足した書き換え（こわれた記録・開いたときの枠・Esc の保存）をかけ、2回かけても同じ', q4.includes('{ tut: true, v: 1 }') && q4.includes('await firstClose(pu).then(() => pu.evaluate(() => openHow()));\n    check(`枠`') && q4.includes('localStorage.clear(); const d') && migrateFirstQa(q4) === q4);
  ok('migrateFirstQa：evaluate・isVisible・shown の形も吹き出しを見る', !q2.includes('遊び方が出る"') && (q2.match(/core-coach/g) || []).length >= 3 && migrateFirstQa(q2) === q2);
  ok('migrateFirstQa：「わかった」は firstClose に・はじめての検査は吹き出しを見る・2回かけても同じ', q1.includes('const firstClose = async') && q1.includes('await firstClose(p);') && q1.includes('await firstClose(q);') && !q1.includes('click("#howto-ok")\n') && q1.includes('#core-coach").waitFor(') && migrateFirstQa(q1) === q1);
}
{
  // SNS への共有（Core.share。版5）：公式のリンクの形・公開の URL だけ・結果のボタンをつなぐ
  const l = Core.share.links('震度よみ 第3回\n🟢🟢\nhttps://satou-aaaaa.github.io/shindo-yomi/');
  ok('共有：X は公式の Web Intent（https://x.com/intent/tweet?text=）、LINE は URL スキーム（https://line.me/R/share?text=）で、文を UTF-8 で符号化する',
    l.x.startsWith('https://x.com/intent/tweet?text=' + encodeURIComponent('震度よみ 第3回\n🟢🟢\nhttps://satou-aaaaa.github.io/shindo-yomi/\n#')) && l.line.startsWith('https://line.me/R/share?text=%E9%9C%87'));
  const ctx = { document: { title: 'テスト｜ゲーム', readyState: 'complete', body: null, querySelector: () => null, getElementById: () => null, addEventListener: () => {} }, location: { origin: 'https://satou-aaaaa.github.io', pathname: '/g/index.html', search: '?x=1', hash: '#hk=ABC' }, navigator: {}, addEventListener: () => {}, setTimeout: (f) => { f(); return 1; }, clearTimeout: () => {}, URLSearchParams };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  ok('共有：ハッシュタグはゲームの名前（タグに使えない字を外す）と「学べる無料ゲーム」の2つまで', ctx.Core.share.tags() === '#テスト #学べる無料ゲーム');
  ok('共有：ハッシュタグを2回足さない', ctx.Core.share.tagged(ctx.Core.share.tagged('a')) === 'a\n#テスト #学べる無料ゲーム');
  ctx.document.querySelector = (q) => (q === 'meta[property="og:title"]' ? { content: '駐車禁止は何m？：ここは何mまで' } : null);
  ok('共有：og:title の「：」より前をタグにし、？ を外す', ctx.Core.share.tags() === '#駐車禁止は何m #学べる無料ゲーム');
  ctx.document.querySelector = (q) => (q === 'meta[property="og:title"]' ? { content: '×はどこだ｜本物の×だけを押せ' } : null);
  ok('共有：× はタグで「バツ」にする', ctx.Core.share.tags() === '#バツはどこだ #学べる無料ゲーム');
  ctx.document.querySelector = () => null;
  ok('共有：URL は公開の所だけ（? と #hk= などを外へ出さない）', ctx.Core.share.url() === 'https://satou-aaaaa.github.io/g/');
  const btn = (id) => ({ id, href: '', target: '', rel: '', onclick: null });
  const b = { toX: btn('toX'), toLine: btn('toLine'), copy: btn('copy'), share: btn('share') };
  ctx.Core.share.wire('結果\nhttps://e/', { querySelector: (q) => b[q.slice(1)] || null });
  ok('共有：wire が #toX・#toLine のリンクと #copy・#share の押したときをつなぐ（自分で押して開くリンク）', b.toX.href.startsWith('https://x.com/intent/tweet?text=') && b.toX.rel === 'noopener' && b.toLine.href.startsWith('https://line.me/R/share?text=') && typeof b.copy.onclick === 'function' && typeof b.share.onclick === 'function');
  ctx.Core.share.wire('x', { querySelector: () => null });
  ok('共有：ボタンの無い画面で wire しても止まらない', true);
}

{
  // ゲームの QA の「写し元・言い方・Ko-fi・🎫」の検査は、ひな形の写しを外したゲームの言葉だけを見る（ownQa。2026-11-27）
  const { ownQa } = await import('./sync-template.mjs');
  const qa = [
    'import path from "node:path";',
    'const html = readFileSync(path.join(root, "index.html"), "utf8"), gen = "";',
    'check("言い方：「必ず」と言い切らない", !/必ず/.test(html + gen));',
    'check("Ko-fi は2か所", (html.match(/ko-fi\\.com/g) || []).length === 2);',
    '{ const k = [...html.matchAll(/ko-fi/g)].map((m) => m.index), f = (i) => html.lastIndexOf("function ", i); }',
    'const bad = html.replace(/<!-- a11y:begin[\\s\\S]*?<!-- a11y:end -->/, "");',
    'check("遊び方がある", html.includes("<!-- a11y:begin"));',
  ].join('\n');
  const once = ownQa(qa);
  ok('ownQa：何度かけても同じ', ownQa(once) === once);
  ok('ownQa：[...html.matchAll(/ko-fi/)] のように ... の後ろの html も替える（同じ行の html を全部そろえる）', /\[\.\.\.gameOwn\(html\)\.matchAll/.test(once) && /f = \(i\) => gameOwn\(html\)\.lastIndexOf/.test(once));
  ok('ownQa：言い方・Ko-fi の check と a11y を外す行だけ gameOwn(html) にし、ほかの check の html はそのまま', /!\/必ず\/\.test\(gameOwn\(html\) \+ gen\)/.test(once) && /\(gameOwn\(html\)\.match\(\/ko-fi/.test(once) && /const bad = gameOwn\(html\);/.test(once) && /check\("遊び方がある", html\.includes/.test(once));
  const def = once.split('\n').find((l) => l.startsWith('const gameOwn = '));
  const gameOwn = new Function(`return ${def.slice('const gameOwn = '.length, -1)}`)();
  const page = '<!-- core:begin -->必ず ko-fi.com/satouaaaaa<!-- core:end -->\n<footer><a href="${Core.KOFI}">Ko-fi</a></footer>\n${showKofi ? Core.kofi("遊んでくれてありがとう", "次のゲームづくり") : ""}';
  const own = gameOwn(page);
  ok('gameOwn：写しの中の言葉を外し、Core.KOFI・Core.kofi を写す前の形にもどす（Ko-fi は2か所）', !own.includes('必ず') && (own.match(/ko-fi\.com/g) || []).length === 2 && /showKofi \? `<p class="note kofi">遊んでくれてありがとう、<a href="https:\/\/ko-fi\.com\/satouaaaaa"/.test(own));
  ok('ownQa：const html = … の無い QA は替えない', ownQa('check("言い方", !/必ず/.test(html));') === 'check("言い方", !/必ず/.test(html));');
}

{
  // 1か所から読む試し（scripts/core-remote.txt。2026-12-01）：写しの形・sw.js の SHELL・一覧
  const { CORE, coreRemoteBlock, coreRemoteList, withCoreShell, CORE_SRC, plan } = await import('./sync-template.mjs');
  const { repoNames } = await import('./repos.mjs');
  ok('coreRemoteBlock：core:begin〜end の印の中に <script src="../game-core/core.js"> だけ（写しの区切りとして読める）', CORE.test(coreRemoteBlock()) && coreRemoteBlock().match(CORE)[0] === coreRemoteBlock() && coreRemoteBlock().includes(`<script id="game-core" src="${CORE_SRC}"></script>`));
  const games = repoNames(['game']);
  const out = coreRemoteList().filter((g) => !games.includes(g));
  ok(`scripts/core-remote.txt のゲームが repos.txt に game である（${out.join('・')}）`, !out.length);
  const sw = 'const SHELL = ["./", "./index.html", "./data.js"]; // 足したらここにも\nconst KEEP = 1;';
  const on = withCoreShell(sw, true);
  ok('withCoreShell：./index.html のすぐあとに ../game-core/core.js を足し、2回かけても同じ', on.startsWith('const SHELL = ["./", "./index.html", "../game-core/core.js", "./data.js"]; // 足したらここにも') && withCoreShell(on, true) === on);
  ok('withCoreShell：一覧から外したら SHELL から外して元にもどる', withCoreShell(on, false) === sw && withCoreShell(sw, false) === sw);
  // 一覧のゲームの名前のフォルダで写すと、index.html は読む形・sw.js の SHELL にも入る
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const name = coreRemoteList()[0];
  if (name) {
    const base = mkdtempSync(`${tmpdir()}/core-remote-`), dir = `${base}/${name}`;
    mkdirSync(dir);
    writeFileSync(`${dir}/index.html`, '<head>\n<!-- core:begin -->\n<script id="game-core">old</script>\n<!-- core:end -->\n</head><script>x</script>');
    writeFileSync(`${dir}/sw.js`, readFileSync('template/sw.js', 'utf8'));
    const todo = Object.fromEntries(plan(dir).map((t) => [t.path, t.next]));
    ok('plan：一覧のゲームは index.html の core を <script src> にする', (todo['index.html'] || '').includes(coreRemoteBlock()) && !(todo['index.html'] || '').includes('old'));
    ok('plan：一覧のゲームは sw.js の SHELL に ../game-core/core.js を足す', /SHELL = \[[^\]]*"\.\.\/game-core\/core\.js"/.test(todo['sw.js'] || ''));
    rmSync(base, { recursive: true, force: true });
  }
}

{
  // 実績の「あと○で…」の言い回し（migrateNextAch）
  const { migrateNextAch } = await import('./sync-template.mjs');
  const a = '<p class="achnext" id="achnext">🎯 あと${nx.left}${nx.unit}で「${nx.name}」</p>';
  const m = migrateNextAch(a);
  ok('migrateNextAch：「実績「名前」まで、あと○」にする', m.includes('実績「${nx.name}」まで、あと${nx.left}${nx.unit}') && !m.includes('で「${nx.name}」'));
  ok('migrateNextAch：何度かけても同じ・形のちがう文は触らない', migrateNextAch(m) === m && migrateNextAch('<p>あと3日</p>') === '<p>あと3日</p>');
}

if (errors.length) { for (const e of errors) console.error(`✗ ${e}`); process.exit(1); }
console.log('✓ game-core（template/core/core.js）');
