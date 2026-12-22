// 新作ゲームのフォルダを、いまのひな形（template/）から始める（Claude は使わない。どの AI でも人でも使える）。
// 使い方: node scripts/new-game.mjs <新しいゲームのフォルダ>   例: node scripts/new-game.mjs ../kotoba-game
// すること: template/ の中身（.github/workflows・.coderabbit.yaml・.claude・.gemini・AGENTS.md・CLAUDE.md・qa/*.mjs・
//           scripts/setup.sh・transfer.js・depth.js・sw.js）を写す。フォルダにもうあるファイルは上書きしない（あとから写すのは sync-template.mjs）。
// store/・core/ は写さない（index.html の印のあいだに sync-template.mjs が写す）
// 写したあとに書くもの（ゲームごとの中身）は最後に出す一覧のとおり。
// きっかけ: 2026-11-07 新作を古いゲームから写して始め、ひな形の直しが届かないまま PR #1 を出した（incidents/2026-11-07-new-game-old-template.md）。
import { readdirSync, statSync, mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const T = join(dirname(fileURLToPath(import.meta.url)), '..', 'template');

export function templateFiles(dir = T) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? templateFiles(p) : [relative(T, p)];
  }).sort();
}

// ファイルとしては写さないもの。store/store.js は index.html の <!-- store:begin -->〜end に sync-template.mjs で写す部品で、
// ファイルを置くと使われない写しが残る（2026-11-17 kitte-ikura #1 で store/store.js が入った。incidents/2026-11-17-new-game-store-file.md）
// core/core.js も同じ（index.html の <!-- core:begin -->〜end に写す部品）。2026-11-22 kikikuru-yomi #1 で core/core.js が入りかけた（incidents/2026-11-22-game-wip-non-game-topics.md）
// kiroku/・parts/ も同じ（index.html・data.js の kiroku:begin・part:<名前>:begin の印のあいだに写す部品）。
// 2026-11-27 life-mikata #1 で kiroku/kiroku.js・parts/*.js が入りかけた（incidents/2026-11-27-new-game-kiroku-parts-files.md）。
// 印で写す部品を template/ に足したら、ここにも足す（check-game-wip.mjs が sync-template.mjs の印と見比べる）
// screens/ は game-core の Core.screens と同じ中身の、ゲーム以外（紹介ページ・Artifact）向けの単体の部品。ゲームには写さない
// （2026-11-27 哲学シリーズの新作で毎回写り、手で消した。incidents/2026-11-27-core-check-hidden-coach-button.md）
// docs/ はゲーム以外の新しいシステムのデザインドック・ADR のひな形（routines/dev-flow.md）。ゲームは体験目標と題材 Issue で進めるので写さない
export const SKIP = ['store/', 'core/', 'kiroku/', 'parts/', 'screens/', 'docs/'];
// ゲームへファイルのまま写すフォルダ。template/ の一番上にフォルダを足したら、ここか SKIP のどちらかに必ず足す（check-game-wip.mjs が見る）
export const COPY_DIRS = ['.claude/', '.gemini/', '.github/', 'a11y/', 'qa/', 'scripts/'];

export function scaffold(to) {
  const copied = [];
  const kept = [];
  for (const f of templateFiles()) {
    if (SKIP.some((d) => f.replaceAll('\\', '/').startsWith(d))) continue; // 部品のもとは写さない（index.html の印のあいだに sync-template.mjs で写す）
    const dest = join(to, f);
    if (existsSync(dest)) { kept.push(f); continue; }
    mkdirSync(dirname(dest), { recursive: true });
    // ゲームの package.json は qa/ にあるので、Dependabot の npm は /qa を見る（ひな形はゲーム以外にも使うので "/" のまま）。
    // 写すその時に書きかえる（あとで書きかえると、途中で止まって次に回したとき "/" のまま kept になる。#533 の CodeRabbit）。
    // 2026-11-19 kenketsu-dekiru #1 で "/" のまま写り、drift-check で見つかった
    if (f.replaceAll('\\', '/') === '.github/dependabot.yml') writeFileSync(dest, readFileSync(join(T, f), 'utf8').replace(/(package-ecosystem: "npm"\r?\n\s+directory: )"\/"/, '$1"/qa"'));
    else copyFileSync(join(T, f), dest);
    copied.push(f);
  }
  return { copied, kept };
}

export const TODO = [
  'AGENTS.md の <> を埋める（見本は kippu-10・kenko-minuki の AGENTS.md。決まりは routines/game-dev.md「共通の形」）',
  'sw.js の // game:begin〜// game:end に CACHE と SHELL を書く',
  'scripts/setup.sh の npm_dir= と next= を確かめる',
  'index.html：</head> の前に <!-- store:begin -->（改行）<!-- store:end --> の2行を置き、load() は return GameStore.load(KEY, mem, { v: 1, fresh, tidy, bank, doneOf, bookOf, objs: [...] }) の1つにする（中身は node scripts/sync-template.mjs <フォルダ> が写す。routines/game-dev-detail.md「保存の読み直し」）',
  'index.html：</head> の前に template/a11y/a11y.html の中身と transfer.js の <script>（data-game・data-keys に <名前>-depth も）、その次に depth.js の <script>（data-game・data-key="<名前>-depth"）',
  '深さ（routines/game-dev.md「1問を深くする」）：Depth.setValid・自信のボタン（Depth.sureHtml・bindSure(鍵, 回の印 cur.id + "|" + cur.i)・judge。答えを選ばないパズルは置かず、drift-allow.json に depth:sure と理由）・2つ目の判断（2段・ひねり・挑戦条件のどれか）・復習（解き終えたときと、まちがえた・ヒントを使ったその時（keep で same を確かめたあとの early()）に Depth.mark・ホームの「復習 N問」で Depth.due・途中の復習 runs.r があれば「復習の続きから」）。sw.js の SHELL に ./depth.js、qa/run.mjs から checkDepth と画面の検査（見本は kenko-minuki・gurafu-minuki）',
  'qa/package.json と qa/run.mjs（見本のゲームの同じ所を grep して必要な所だけ写す）',
  'manifest.webmanifest・アイコン・og.png（tools/make-icons.cjs・make-og.cjs）・.github/ISSUE_TEMPLATE/feedback.yml',
  'data.js：上級（hardTags）は、むずかしい段階の種類を 6 つ以上（1日3種類なら）用意し、選び方は template/parts/data/hardPick.js を `// part:hardPick:begin`〜`// part:hardPick:end` の印つきで写して使う（でたらめに3つ選ぶだけだと前の日と6割重なる。incidents/2026-12-22-hard-kinds-repeat.md）。数の選び肢を作るなら、正解が大きさの真ん中ばかりにならないようにする（routines/game-fun.md の「直すもの」）',
  'PR #1 の前に: node scripts/game-fun.mjs <フォルダ> を回し、△（前の日の上級・大きさの真ん中・長さ）が無いことを確かめる。あれば公開前に直す（公開後に直す PR を出すと、全ゲームを後から1本ずつ直すことになる）',
  'PR #1 の前に: LOCAL_ROOT=<親> REPOS=<名前> node scripts/drift-check.mjs と node scripts/sync-template.mjs --check <フォルダ> と node scripts/game-ja.mjs --strict <フォルダ>（PR の Game QA と同じ日本語の検査。ゲームの qa/run.mjs には入っていない。incidents/2026-11-30-new-game-ja-check-only-in-ci.md）',
];

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const to = process.argv[2];
  if (!to) { console.error('使い方: node scripts/new-game.mjs <新しいゲームのフォルダ>'); process.exit(2); }
  const { copied, kept } = scaffold(to);
  console.log(`写した: ${copied.length} ファイル${kept.length ? `（もうあったので残した: ${kept.join(', ')}）` : ''}`);
  console.log('このあと書くもの:');
  for (const t of TODO) console.log(`- ${t}`);
}
