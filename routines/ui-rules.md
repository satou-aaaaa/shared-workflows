# 画面の決まり（UI/UX。ゲームもアプリも、画面を作る・直す・共通部品を足すたび）
<!-- style: v1 -->

（2026-11-23 satou さん「ホーム画面がごちゃごちゃになることがよくある」「共通の、UI/UX のルールもあったほうがよさそう」。
U10〜U12 は同じ日の「AI が作るページはペライチが多く、情報をすべて同じページに入れようとするため、見づらい」）

## 目的

どのゲーム・アプリでも、ホームを「いちばんやりたいことが一目で分かり、重ならず、同じ入口が二重に出ない」形にそろえる。
共通部品を足すたびにホームが散らかるのを、決まりと検査で止める。

## 使う道具

- 検査：`node <shared-workflows>/scripts/ui-check.mjs --default`（リポジトリの一番上で。ホームを 390×844 と 1366×768 で測る）。PR では共通部品 `ui-check.yml` が、毎日は `common-check.yml` が同じものを回す。
- 見やすさ・色・文字の検査：ゲームの `qa/a11y.mjs`（`template/qa/a11y.mjs` の写し）。
- 画面の切り替え：単体の部品 `template/screens/screens.js`（どのリポジトリ・Artifact でも。`window.Screens`）。ゲームは game-core の `Core.screens`（`template/core/core.js`）に同じ中身がある（check-core が同じかを見る）。`<section data-screen="…">` を並べると、URL の `#` で1つだけ見せる。動きの検査は `scripts/check-screens.mjs`（Selftest）。
- 許すときの書き方：リポジトリの `qa/ui-check.json` の `"allow": [{ "rule": "home-max", "screen": "home@390", "reason": "…" }]`（rule は covered・dup・home-max・overflow・unnamed・page-h2・page-tall・page-nest・page-dest。理由の無い許しは置かない）。

## 決まり

| 番号 | 決まり | 数 | 根拠 | 検査 |
| --- | --- | --- | --- | --- |
| U1 | 浮いた部品（position: fixed・sticky のボタン・帯）で、押せる所を隠さない | 0 | WCAG 2.2 SC 2.4.11 Focus Not Obscured | ui-check（落とす） |
| U2 | 同じ働きの入口は1つの画面に1つ（見やすさ・引き継ぎ・共有・感想・応援）。共通部品の入口はフッターにまとめる。文字の大きさは「見やすさ」の中で選ぶ（画面に「文字 あ あ あ」を別に置かない） | 1つ | WCAG SC 3.2.4 Consistent Identification | ui-check（落とす。文字の大きさの二重も 2026-11-30 から落とす。incidents/2026-11-29-home-max-duplicate-font-size.md）・qa/a11y.mjs |
| U3 | ホームで開いてすぐ見える押せる物は、スマホの幅で18まで。目立つ色の大きなボタンは「今日の〇〇」の1つだけ | 18 | Hick の法則・段階的に見せる（NN/g Progressive Disclosure）・Material Design 3 Buttons（強いボタンは1画面に1つ） | ui-check（落とす） |
| U4 | 横にはみ出さない（横スクロールを出さない） | 0 | WCAG SC 1.4.10 Reflow | ui-check（落とす） |
| U5 | 押す所は 44×44px 以上（文の中のリンクは除く） | 44px | Apple HIG Buttons（44×44pt）・Material（48×48dp）・WCAG SC 2.5.5／2.5.8（最低 24px） | ゲームの qa/run.mjs・ui-check（24px 未満を基準と比べる） |
| U6 | 本文の字は 16px 以上、12px 未満は使わない | 16px・12px | Apple HIG Typography（本文 17pt） | ui-check（基準と比べる） |
| U7 | 字と背景のコントラストは 4.5:1 以上。色だけで分けない | 4.5:1 | WCAG SC 1.4.3・1.4.1 | qa/a11y.mjs |
| U8 | 名前の無いボタンを置かない（記号だけなら aria-label） | 0 | WCAG SC 4.1.2 | ui-check・qa/a11y.mjs |
| U10 | 1つの画面に目的は1つ。目的が2つ以上（遊ぶ・記録・帳・調べる・備える など）なら画面を分け、ホームは入口と「今日の〇〇」だけにする。1つの画面の見出し（h2）は5つまで | 5 | NN/g Progressive Disclosure（最初は大事な数個だけ）・デジタル庁ウェブサイトの改善事例（件数に上限） | ui-check（分けたページは落とす・ペライチは ⚠） |
| U11 | 1つの画面の長さは、スマホの幅で画面3つ分まで。超えたら画面を分けるか、拾い読みの所（出典・細かい説明）だけ畳む | 3画面分 | NN/g Accordions for Complex Content・Content Dispersion | ui-check（同上） |
| U12 | 主な行き先（ホームのほかの画面）は5まで。畳む（details）のは1段まで。全部読む手順・答えは畳まない | 5・1段 | Android Layouts and navigation patterns（ナビは3〜5）・Apple HIG Tab bars・NN/g（2段を超えると迷う） | ui-check（同上） |
| U13 | 遊び方の入口は、全ゲームで同じ所（ページのいちばん上の右の「？ 遊び方」。共通部品 game-core が置く）。浮かせない。ホームで重なるときだけ要るぶん空け、空けると1画面目のボタンが外へ出るときとほかの画面では重なるあいだ隠す（そのときはフッターの「遊び方」から開く） | 1つ | NN/g「Help and Documentation」（いつでも同じ所から開ける）・WCAG SC 3.2.3 Consistent Navigation | ui-check（落とす）・template/qa/core-check.mjs |
| U9 | はじめての人に長い説明の窓を先に出さない。練習の1問とその場の吹き出しで教える | — | NN/g・Andersen ら CHI 2012（[game-dev-detail.md](game-dev-detail.md)「遊び方」） | drift-check `first:howto`・game-explore |
| U14 | 1つのページに見出し h1 は1つ（ページの題）。404 などの短いページも | 1つ | WCAG SC 1.3.1 Info and Relationships・2.4.6 Headings and Labels | ui-check（`"h1": true` のとき落とす） |
| U15 | 日本語の本文は文節で折り、段落の最後の行に1〜2文字（「す。」「い。」だけ）が落ちない | 1つ | W3C「日本語組版処理の要件 JLReq」（行頭・行末の扱い）・MDN `word-break: auto-phrase`・`text-wrap: pretty` | ui-check（`"orphans": true` のとき落とす） |
| U16 | 上に固定の帯（sticky・fixed）があるページは、`html { scroll-padding-top }` を帯の高さ以上にする。Tab で動いた先・`#` の飛び先が帯の下に隠れない | 帯の高さ以上 | WCAG 2.2 SC 2.4.11 Focus Not Obscured | coedo-kit `ui/base.css`・test/kit.test.js |
| U17 | 入力のエラーは、その入力欄の真下に、色だけでなく記号か語（「⚠」「エラー：」）つきで出す。入力欄には `aria-invalid="true"` と `aria-describedby`。直し方も一言添える | 1つ | デジタル庁デザインシステム フォーム（エラーは入力欄の真下）・WCAG SC 1.4.1・3.3.1・3.3.3・NN/g Error-Message Guidelines | coedo-kit `ui/base.css`（`.err::before`・`[aria-invalid]`） |
| U18 | 強制カラーモード（`forced-colors: active`）でも、枠・押せる所・選んだ状態・フォーカスが分かる。背景色だけで区別しない | 3:1 | デジタル庁デザインシステム（強制カラーモード対応）・WCAG SC 1.4.11 | coedo-kit `ui/base.css`（`@media (forced-colors: active)`） |
| U19 | 同じ情報を同じ手順の中で二度入力させない（前に入れたものは自動で入れるか選ばせる）。ログインで記憶・書き写し・パズルを要求しない（メールのリンク・パスキーはよい）。ドラッグだけの操作を作らない | 0 | WCAG 2.2 SC 3.3.7 Redundant Entry・3.3.8 Accessible Authentication・2.5.7 Dragging Movements・3.2.6 Consistent Help | 画面の作りを変えるとき人か AI が確かめる（機械では見つけにくい） |
| U20 | 入力の確かめは「送る」を押したときにする（欄を離れた時点では確かめない）。エラーがあれば、入れた内容は残したまま、ページ上部に「エラーの一覧」（各行は該当の欄へのリンク）を出してフォーカスを移し、ページの題の先頭に「エラー：」を付ける。欄の近くにも個別のエラーを出す（U17）。サーバー側の確かめは必ずする | 1つ | GOV.UK Design System「Validation」「Error summary」 | 画面を作り直すとき人か AI が確かめる |
| U21 | 待ち時間の見せ方：1秒未満は何も出さない、1〜3秒は回る印、3秒以上は文字（何をしているか）も添える。失敗したら「何が起きたか・次にすること・やり直すボタン」を出す。状態を知らせる所（`role="status"`）は最初から置いておく。読み込みを始めたボタンは無効にしない | 3秒 | GitHub Primer「Loading」 | 画面を作り直すとき人か AI が確かめる |
| U22 | 保存は押して保存（保存ボタンはページに1つ、無効にも隠しもしない）。失敗しても入力は残し、失敗したことを知らせる。消すなど取り返しのつかない操作は、送る前に確かめる。大事な結果の知らせは消えるトースト（時間で消える帯）にしない。スイッチのような即時の操作だけ自動保存し、保存できたことを文字で出す | 1つ | GitHub Primer「Saving」 | 画面を作り直すとき人か AI が確かめる |
| U23 | 空の画面は「題（何のための所か・なぜ空か）」「次の一手のボタンを1つ」だけ。「問題が発生しました」のような曖昧な文を使わず、エラーなら何が起きたか・直し方を書く | 1つ | GitHub Primer「Empty states」・Shopify Polaris「Empty state」 | 画面を作り直すとき人か AI が確かめる |
| U24 | 窓（ダイアログ）は標準の `<dialog>` を使い、開いたら中へフォーカスを移し、消す確認の窓は「やめる」にフォーカスを置き、閉じたら開いた所へ戻す。Esc で閉じる。ラベルを付ける責任は作る側にある | 0 | Radix Primitives「Accessibility」・WAI-ARIA Authoring Practices（Dialog） | coedo-kit `ui/a11y.js` が実装済み。新しい窓も同じ形 |
| U26 | ボタン・開閉の見出し・表の見出しなど、字だけが入った箱は、字の上の余白と下の余白の差を 3px 以内にする（`min-height` だけ決めて字が上に寄らない。`.badge.brand` のように別の部品の class 名が重なって背が伸びない） | 0 | ui-check `layout`（vcenter）。2026-12-15 開閉の見出し・バッジの字の上寄り | 直す所は coedo-kit `ui/base.css` 1つ |
| U27 | 字が入れ物からはみ出して切れない（`overflow: hidden` の中に入りきらない字）。省くなら `text-overflow: ellipsis` と決める | 0 | ui-check `layout`（clip） | |
| U28 | 字を持つ別々の部品どうしが重ならない（行をまたぐリンクは行ごとの箱で見る。絶対配置の意図した重ねは見ない） | 0 | ui-check `layout`（overlap） | |
| U29 | 同じ行に並んだ同じ大きさの箱は、字の位置を 2px 以内にそろえる。ボタン・見出し・表の見出しの最後の行に 1〜2 字だけ落とさない（U15 と同じ。`word-break: auto-phrase; text-wrap: pretty`） | 0 | ui-check `layout`（rowalign・wrap） | 画面の写真の差分は `--shots <フォルダ>`（作る）・`--shots-compare <フォルダ>`（0.5% を超えたら落とす） |
| U30 | 主な操作（その画面でいちばんやりたいこと。「新しい〇〇を作る」「申請する」）は、一覧が長くなっても最初の画面（スクロールなし）に見え、ほかの部品に覆われない。一覧の下に置かない | 最初の画面 | NN/g「Primary Action」・Nielsen の10原則 #6・#7・GOV.UK「Start pages」・SmartHR Design System（一覧の上に「追加」の主ボタン） | coedo-kit `testing/ux.mjs` checkPrimaryVisible（各サービスの test/ux-e2e.test.js・本物のブラウザ） |
| U31 | 入力エラー（クライアント・サーバーのどちらも）は、欄の近くに出て、欄に `aria-invalid` と `aria-describedby` でつながり、送ったあとフォーカスがその欄かエラーの一覧へ移る。ページの下の1か所にまとめて出さない（U17・U20 の機械検査） | 160px 以内 | WCAG 2.2 SC 3.3.1・4.1.3・NN/g「Error-Message Guidelines」・GOV.UK「Error summary」・Baymard「Inline form validation」 | `testing/ux.mjs` checkFieldError |
| U32 | 機能を黙って無反応にしない：押したら必ず「始まった・できた・できなかった（理由と代わりの方法）」のどれかが画面に見える。声で入力は、使える端末・使えない端末・API の無いブラウザ・無音・マイク拒否のすべてで見える。ブラウザの機能を止めるヘッダー（Permissions-Policy など）で自分の機能を止めない | 0 | Nielsen の10原則 #1（状態の見える化）・WCAG 2.2 SC 4.1.3 Status Messages・MDN Permissions-Policy | `testing/ux.mjs` checkVoice（本物の public/_headers を付けて動かす） |
| U33 | 1つの仕事（募集を作る・申請を出す・ログインする）の操作の数（クリック・入力・キー）に上限を決め、増やさない。減らしたら上限も下げる。増やすときは理由を config に書く | 仕事ごと | NN/g「Interaction cost」・Nielsen #7・GOV.UK「One thing per page」 | `testing/ux.mjs` counted（config の `tasks` の budget） |
| U34 | ログインは最後まで通る：本番はメールのリンクで入れ、検証サイトはメールの代わりにリンクが画面に出て押すと入れる | 通る | Nielsen #1・#9・ADR-0007 | `testing/ux.mjs` checkLogin |
| U35 | スマホ幅（390px）で、断られた・保存した知らせは、押した所の近く（画面の中）に出る。出る場所が画面の外になるときは、見える所へ動かす。畳みの見出し・目次など押す所は高さ44px（本文中のリンクは除く）。枠の見出しは枠の線をまたがない。`btn ○○` の種類はすべて見た目の決めがある | 守る | WCAG 2.2 SC 2.5.8・4.1.3／Apple HIG・Material の押す大きさ／2026-12-22 スマホで実際に操作して見つけた（incidents/2026-12-23-mobile-never-operated.md）。各サービスの `test/mobile*.test.js`。測る道具は `scripts/mobile-audit.mjs` |

### ページの分け方（U10〜U12。ゲームもアプリも紹介ページも）

1. 中身を「目的」で分ける（例：遊ぶ・記録・帳・このゲームについて／調べる・備える・地図）。目的が1つなら分けない（細切れにしない）。
2. 1つ目の `<section data-screen="home">` をホームにし、ほかは `<section data-screen="kiroku" data-title="記録" hidden>` のように並べる。画面を変えたときのゲームの描き直しは `document.addEventListener("core:screen", (e) => …e.detail.id…)`。
3. ホームの入口は `<a href="#kiroku">記録</a>`（大きめのカードの並び、3〜5個）。各画面に `<a href="#">ホームへ</a>` を置く。ブラウザの「戻る」でも戻れる。
4. フッター（共通部品の入口）は section の外に置き、どの画面にも出す。
5. 1つの画面の中で拾い読みされる所（出典・細かい説明・よくある質問）だけ `details` で畳む。手順・答え・遊びに要る説明は畳まない。
6. 画面を JS で描き替える前からのゲーム（`app.innerHTML = …`）は、data-screen に作り直さず、画面を描く関数の最初で `Core.screens.mark("dex")`（ホームは `mark("")`）、起動時に一度 `Core.screens.route({ dex: book, cal: () => cal(), ach: achView }, home)` を足す。スマホの「戻る」でゲームから出ずにホームへ戻る。
7. ゲーム以外（アプリ・紹介ページ・ほかのプロジェクト・Artifact）は `template/screens/screens.js` を写して読む（1ファイルの Artifact は中身を script タグに貼る）。claude.ai のほかのプロジェクトでは、スキル page-split（`bootstrap/skills/page-split/SKILL.md`）が同じ手順を持つ。

使い分け（NN/g Tabs vs. Accordions）：

| 中身 | 使うもの |
| --- | --- |
| 目的のちがう中身が2つ以上 | 画面を分ける（data-screen） |
| 同じ画面の中で、長い並びの区分が2〜4（例：今週・今月） | 画面の中のタブ（role="tablist"） |
| 短い項目がたくさんで、必要な所だけ読む | details で畳む（1段まで） |
| 上から順に全部読む1つの話 | 分けずに1画面（3画面分まで） |

### ホームの並び（ゲーム）

上から次の順。新しい共通部品の入口は「6. フッター」に足し、1〜5 の段には足さない。

1. 題と1行の説明
2. 今日の〇〇（目立つ色の大きなボタン。1つだけ）
3. ほかの遊び方（上級・とことん・練習）
4. 帳・カレンダー・実績
5. 記録（遊んだ日・正解した数・続けた日）
6. フッター（遊び方・このゲームについて・見やすさ・成績・引き継ぎ・共有・感想を送る・Ko-fi で応援）。「成績」は共通部品 kiroku が見やすさの後ろに足す。「共有」は `<a href="#" data-share>共有</a>`（game-core の Core.share が窓を開く。X・LINE・端末の共有・コピー。ハッシュタグは #ゲーム名 #学べる無料ゲーム）

### 有料サービス・会社のサイト（2026-12-09〜）

（satou さん「今あるサービスのデザインを改善したい。見た目がおかしいところがある。ゲームの仕組みを使って UI/UX の検査も」）

有料サービス（Cloudflare Workers の public/）と会社のサイトは、ゲームより厳しく、次を基準が無くても落とす。`qa/ui-check.json` に書く：

```json
{ "root": "public", "widths": [390, 1280], "schemes": ["light", "dark"], "contrast": true, "targets": "fail", "h1": true,
  "screens": [{ "name": "top", "path": "index.html" }, { "name": "404", "path": "404.html" }] }
```

- `schemes` に dark を入れると、暗い画面（`prefers-color-scheme: dark`）でもスマホの幅で測る（暗い画面だけ読めない字を見つける）。
- `contrast`：画面に出た字の色と下の地の色で 4.5:1（大きな字 3:1）を測る（U7。CSS の色の組み合わせだけを見る各サービスの test/design.test.js で見えない、ページごとの色の付け方・opacity の重ね・暗い画面の上書き漏れを見つける）。
- `targets: "fail"`：24px より小さい押す所を落とす（U5。フッターや 404 の文字だけのリンクも `display: inline-block; padding: 4px 0` などで 24px 以上に）。
- `h1`：h1 が1つ（U14）。
- `orphans`：段落・リスト・表のセルの最後の行に1〜2文字だけ落ちた文を落とす（U15）。直し方は CSS の `word-break: auto-phrase; text-wrap: pretty`（Chrome 119+。ほかのブラウザは今までどおり）。
- `presets`：見やすさの設定（coedo-kit の ui/a11y.js。文字を大きく・読みやすい字・行と字の間・ふりがな・くっきり）を localStorage に入れた形でも、スマホの幅で測る（行は「画面@390+名前」。はみ出し・隠れ・コントラストなどの決まりだけ。WCAG 1.4.4・1.4.12）。サービスでは次の2つを入れる：
  `"presets": [{ "name": "a11y", "localStorage": { "coedo-a11y-v1": "{\"fs\":2,\"font\":\"ud\",\"sp\":1,\"ruby\":1}" } }, { "name": "hc", "localStorage": { "coedo-a11y-v1": "{\"color\":\"hc\"}" } }]`
- 画面はログイン前に出る静的なページだけ（API は 404）。ログインのあとの画面は各サービスの `tools/ui-check.mjs`（E2E）が見る。
- 機械の検査で見つかるのは問題の半分ほど（Deque の調べで約57%）。画面の作りを変えたら、写し（`tools/ui-check.mjs --shots`）を人か AI が目で見る。


### 人の目が無くても質を保つ仕組み（2026-12-15 satou さん「人の目が入らなくても質の高いものを作れる仕組み・継続的に改善」）

人が触って見つけた4つの不具合（声で入力が動かない・エラーが欄の横に出ない・主ボタンが一覧に埋もれる・検証サイトでログインのリンクが出ない）が、静的に測る ui-check をすり抜けた。次の3段で、人に頼らず止める。

1. **落とす検査（毎回・機械）**：各サービスの `test/ux-e2e.test.js`（coedo-kit の ADR-0028）が、本物のブラウザで U30〜U34 を操作して確かめる。画面・入力欄・声の欄・仕事を足したら `test/ux.config.mjs` にも1行足す。落ちたら直す（試験を弱めない）。
2. **採点する見直し（毎日の改善の回・AI）**：[service-improve.md](service-improve.md)「UI の見直し」。`UX_SHOTS=ui-shots` で撮った画面の写しを、下の見本と Nielsen の10原則・WCAG 2.2・U の表で採点し、基準に届かない所を試験にしてから直す。新しい定期実行は作らず、既存の回に入れる。
3. **見本（参照するもの）**：公開されている設計の決まりと、有名サービスの作り。作りを真似るのでなく、基準の見本として比べる。
   - SmartHR Design System https://smarthr.design/ ・freee アクセシビリティ・ガイドライン https://a11y-guidelines.freee.co.jp/ ・デジタル庁 DADS https://design.digital.go.jp/dads/ （日本の業務ソフト。ボタンの階層・フォーム・エラー）
   - GOV.UK Design System https://design-system.service.gov.uk/ ・GitHub Primer https://primer.style/ ・Shopify Polaris https://polaris.shopify.com/ （エラーの一覧・空の画面・保存と読み込み）
   - Stripe・Linear・Notion の画面は、手で触って「主な操作の位置・空の画面の次の一手・エラーが欄の真下に出る」を比べる（公開された設計書でなく、画面そのものを見本にする）。
   - 専門家：Nielsen Norman Group https://www.nngroup.com/ ・Baymard Institute https://baymard.com/ ・W3C WCAG 2.2 https://www.w3.org/TR/WCAG22/

## 手順

1. 画面を変えたら、リポジトリの一番上で `node <shared-workflows>/scripts/ui-check.mjs --default` を回す（設定ファイル `qa/ui-check.json` があればそれを渡す）。
2. ❌ の行を、下の表で直す。
3. 共通部品に入口（ボタン・リンク）を足すときは、ホームのフッターに置く形にし、全ゲームで手順1を回して ❌ が増えないことを確かめる。

| もし | すること |
| --- | --- |
| U1 固定の部品の下に隠れた押せる所 | 浮いた部品を消すか、隠れる側の画面に同じ入口を置いて浮いた部品を出さない（見やすさ v8 の形） |
| U2 同じ働きの入口が二重 | フッターの1つだけを残す |
| U3 ホームで押せる物が18を超える | 使う回数の少ないものを `details` に畳むか、別の画面（帳・設定）へ移す |
| U4 はみ出し | 幅の決まった部品に `max-width: 100%`・折り返し |
| U10・U11 見出しが多い・長い（⚠ ペライチ） | 「ページの分け方」で目的ごとに data-screen へ分ける。前からあるゲームは ⚠ のままでよいが、画面を大きく直すときに分ける |
| U12 畳みの入れ子・行き先が多い | 入れ子をやめて1段にする。行き先は似たものをまとめて5までにする |
| それでも直せない・直すと遊びが壊れる | `qa/ui-check.json` の allow に理由つきで書き、PR 本文にも書く |
| どれにも当たらない | 止めて、shared-workflows に Issue（ラベル needs-decision）で状況を書く |

## 完了条件

- 手順1の検査が ✓（決まりを守っています）で終わる。
- 足した allow には理由が書いてある。

## やってはいけないこと

- 共通部品の入口を、ホームの上の段（2〜5）や浮いたボタンで足さない。
- 新しく作るページで、目的のちがう中身を1つの画面に縦に積まない（U10）。画面の切り替えを自分で書かず `Core.screens` を使う。
- 畳んだ中にさらに畳まない。全部読む中身を畳んで隠さない（U12）。
- 行き先や見出しを「その他」「そのほか」にしない。中身を名前どおりの行き先（学ぶ・記録・さがす・設定・このアプリについて）へ分ける。設定に入れるのはたまに変える好みと記録の引っ越しだけで、説明・個人情報・感想は「このアプリについて」へ（Android「Settings」・Material「Settings」・NN/g「Category names suck」。incidents/2026-11-29-tenbin-sonota-duplicate-label.md）。
- 同じ言葉の見出し・入口を1つの画面に2つ見せない（外側の控えと中身の両方を出さない。括弧の中も同じ言葉に数える）。
- 検査を通すためだけに allow を足さない（理由は「遊びの中身として要る」ものだけ）。
- ゲームの写しで見やすさの部品（a11y:begin〜end）を直さない。直すのはひな形（`template/a11y/a11y.html`）。

## 出典

- WCAG 2.2 の新しい基準 9つ：https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- デジタル庁デザインシステム（DADS）：https://design.digital.go.jp/dads/
- GOV.UK Design System, Validation：https://design-system.service.gov.uk/patterns/validation/
- GitHub Primer, UI patterns（Loading・Saving・Empty states・Forms）：https://primer.style/product/ui-patterns/
- Shopify Polaris, Empty state：https://polaris.shopify.com/components/layout-and-structure/empty-state
- Radix Primitives, Accessibility：https://www.radix-ui.com/primitives/docs/overview/accessibility
- WCAG 2.2 Understanding SC 2.4.11 Focus Not Obscured (Minimum)：https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html
- Playwright Best Practices：https://playwright.dev/docs/best-practices
- NN/g Error-Message Guidelines：https://www.nngroup.com/articles/errors-forms-design-guidelines/
- Baymard Inline form validation：https://baymard.com/blog/inline-form-validation
- Apple Human Interface Guidelines, Buttons：https://developer.apple.com/design/human-interface-guidelines/buttons
- Nielsen Norman Group, Progressive Disclosure：https://www.nngroup.com/articles/progressive-disclosure/
- Material Design 3, Buttons：https://m3.material.io/components/buttons/guidelines
- Nielsen Norman Group, Accordions for Complex Content：https://www.nngroup.com/articles/accordions-complex-content/
- Nielsen Norman Group, Content Dispersion：https://www.nngroup.com/articles/content-dispersion/
- Nielsen Norman Group, Tabs vs. Accordions：https://www.nngroup.com/videos/tabs-vs-accordions/
- Android Developers, Layouts and navigation patterns：https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns
- Apple Human Interface Guidelines, Tab bars：https://developer.apple.com/design/human-interface-guidelines/tab-bars
- GOV.UK Design Notes, One thing per page：https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/
- デジタル庁 利用者中心のアプローチ ガイドブック 事例3 デジタル庁ウェブサイト：https://www.digital.go.jp/resources/user-centered-approach-guidebook/case-study/digital-agency-website
