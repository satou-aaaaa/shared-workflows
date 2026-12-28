# エージェントのチェック機構の一覧

エージェントが自律で動いても壊れたまま進まないようにする仕組みを、見張る順（変更を作るとき → マージ前 → 公開後 → 定期）に並べた表。
各行の「どこ」が正。ここには、何を見つけるかと、立ち上げ直すときに要るものだけを書く。

考え方: 変更を小さく出して検査で確かめる・壊れたら直すより先に戻す・壊れた割合で自動の範囲を絞る（DORA の指標、Google SRE のエラーバジェット）。
人が見るのは取り消せないことだけにして、ほかは仕組みで止める（[routines/autonomy.md](../routines/autonomy.md)）。

## 1. 変更を作るとき（エージェント自身）

| 仕組み | 見つけるもの | どこ | 立ち上げで要るもの |
| --- | --- | --- | --- |
| push 前の確認 | 自分の変更で壊れた検査 | [pr.md](../routines/pr.md)、各リポジトリの `AGENTS.md`「push する前の確認」、スキル pr-flow | `template/AGENTS.md` を埋める、スキルを保存（[skills/](skills/)） |
| 準備の1コマンド | 人・ほかの AI・クラウドセッションが同じ手順で動かせない（準備の手順の古び） | 各リポジトリの `scripts/setup.sh`・`.claude/settings.json`（SessionStart フック）・`setup-check.yml`（PR と月1）。ひな形そのものは `scripts/check-setup-template.sh`（Lint）、写しの版の古さは `scripts/drift-check.mjs`（週次まとめ） | `template/scripts/setup.sh`・`template/.claude/settings.json`・呼び出し側を入れる |
| 確かめてから「できた」と言う・2回でだめなら仕切り直す | 確かめていない完了報告、同じ失敗の繰り返し | [common.md](../routines/common.md)「エージェントの使い方」「CI が赤のとき」 | なし（common.md を読めばよい） |
| 秘密の混入の検知（手元） | API キー・トークン | sandbox の `hooks/check-secrets.mjs` など各リポジトリ | リポジトリごと |

## 2. マージ前（PR）

| 仕組み | 見つけるもの | どこ | 立ち上げで要るもの |
| --- | --- | --- | --- |
| 各リポジトリの QA・テスト | 動かない・止まる・見た目の崩れ | 各リポジトリの CI（`qa/` など） | onboarding.md の 2 |
| Lint（このリポジトリ） | ワークフローの書き間違い（actionlint）・危ない書き方（zizmor）・ひな形の危ない書き方（Semgrep：eval・document.write・鍵への Math.random・noopener なし）・立ち上げ手順の抜け（bootstrap）・問題の記録の形（incidents）・run: で落ちた番号を `code=$?` で後から拾う書き方（bash -e で段ごと止まる） | `.github/workflows/lint.yml`・`zizmor.yml`・`scripts/check-bootstrap.mjs`・`scripts/check-incidents.mjs`・`scripts/check-exit-codes.mjs`・`scripts/check-semgrep.sh`・`scripts/semgrep/rules.yml` | ★ main の Ruleset で actionlint を必須に |
| Design doc | デザインドック（docs/design/）・ADR（docs/decisions/）の見出しの抜け・状態の値・「下書き」から進めたのに書き残し・ほかの案が1つだけ・出典の URL が無い・番号の重なり。ADR は Y 文の要約・案ごとのよい点と悪い点・取り消しやすさ・守らせる検査のファイルが本当にあるか・置き換えのつながり・一覧 README.md の古さ。PR では、採用した ADR の本文の書き換え・消し、ADR が要る変更（依存の追加・Cloudflare の設定・DB の形・CSP）なのに ADR が無い（本文の「ADR不要: 理由」で通す）。デザインドック（template: 2）は用語表・受け入れ条件（前提・もし・ならば）も見る。あわせて `dev-quality.mjs`：コードを変えてテストを変えていない・受け入れ条件の番号がテストに無い・カバレッジ（行・分岐）の下限・ドメインの層が外を使う・用語表に無い名前・層の依存の向き（`layers`。内側が外側を import しない。ADR-0009）・整える点数が基準より悪くなったファイル（`refactor`。docs/refactor-baseline.json があるときだけ）（既定は知らせだけ。quality.json の strict で止める）。このリポジトリ自身の ADR も Lint が見る。道具の見分け方は Lint の `design-doc.mjs --self-test`・`dev-quality.mjs --self-test` | `design-doc.yml`・`scripts/design-doc.mjs`・呼び出しは `template/docs/design-doc-workflow.yml` | 新しいシステムのリポジトリに呼び出しを写す（[dev-flow.md](../routines/dev-flow.md) 手順 11） |
| 整える・赤の確認 | `refactor-scan.mjs`：複雑さ・長さ・入れ子・重なり・カバレッジの点数で整える所を並べ、基準（docs/refactor-baseline.json）より悪くなったら止める。`red-first.mjs`：変えた試験を直す前のコードで走らせ、落ちるかを見る（直しの PR で通るなら問題）。どちらも手元で回す依存なしの道具。Lint の `--self-test` が見る | `scripts/refactor-scan.mjs`・`scripts/red-first.mjs`（手順は [dev-flow.md](../routines/dev-flow.md) K・L） | なし（毎日の改善の回 service-improve.md が使う） |
| Selftest（このリポジトリ） | 共通部品を PR の段階で実際に動かす（秘密の検査・公開後の確認のスクリプトが「正常」と「壊れている」を見分けられるか） | `selftest.yml` | なし |
| Permission guard（このリポジトリ） | `routines/autonomy.md`・`common.md` を変える PR にラベル「satou承認」が無い | `permission-guard.yml` | ラベル「satou承認」 |
| UI check | 画面の使いやすさの悪化（開いてすぐ押せる部品の数が基準 +1 を超える・24px 未満の押す所や 12px 未満の字が増える）。詳細などは click で開いてから数える。基準が無くても、決まり（[ui-rules.md](../routines/ui-rules.md) U1〜U4：固定の部品で隠す・同じ入口が二重・ホームで押せる物がスマホで18を超える・はみ出し・名前の無いボタン）は落とす。ページの分け方（U10〜U12：1画面の見出し5まで・長さはスマホ3画面分まで・畳みは1段・行き先5まで）は、画面を分けた（data-screen）ページと `"pages": "fail"` で落とし、前からあるペライチは ⚠ で知らせる。data-screen があれば # を順に開いて画面ごとに測る。設定ファイルが無いリポジトリはホーム（はじめての案内を閉じたあと）を見る（`--default`）。有料サービス・会社のサイトは設定で、暗い画面（`schemes`）・画面に出た字のコントラスト（`contrast`）・24px 未満の押す所（`targets`）・h1 が1つ（`h1`）も落とす（ui-rules.md「有料サービス・会社のサイト」） | `ui-check.yml`・`scripts/ui-check.mjs`・画面の切り替え（`template/screens/screens.js`・`Core.screens`）の動きは `scripts/check-screens.mjs`（Selftest） | 呼ぶ側の `qa/ui-check.json`（無くても動く）と基準（`--update-baseline`） |
| 見やすさの検査（ゲーム） | 色だけに頼る・字のコントラスト不足・字間を広げると崩れる・動き続ける・Tab の枠が無い・名前の無いボタン・知らせの場所が無い・斜体・決めつけの言葉。見やすさの設定がひな形とちがう | 各ゲームの `qa/a11y.mjs`（`template/qa/a11y.mjs` の写し。`qa/run.mjs` から回す）・`template/a11y/a11y.html`。写しのずれは `scripts/drift-check.mjs` | 新作に2つを写す（[game-dev.md](../routines/game-dev.md)「だれでも遊べるように」） |
| 保存の読み直しの共通部品（ゲーム） | 2つの写しの合わせ方のまちがい（とことんを終えたあとに古い回が戻る・数が減る・別の回の取りちがえ）。共通部品を使わず自分で合わせている・写しがひな形とちがう | `template/store/store.js`・`scripts/check-store.mjs`（check.sh と Lint）・`scripts/drift-check.mjs`（store:load・store:block）・写しは `scripts/sync-template.mjs` | 新作は index.html に store:begin〜end を置き、load() を GameStore.load にする（[game-dev.md](../routines/game-dev.md)「保存の読み直し」） |
| ゲームの共通部品 game-core（ゲーム） | 手で写した小さな関数のずれ（「動きを減らす」でも震える・お知らせが読み上げられない・esc が " を変えない・num の直しが届かない）・はじめての案内（練習1問の吹き出し）が押す所を隠す・消えない・二度出る・感想フォームのリンク | `template/core/core.js`・`scripts/check-core.mjs`（check.sh と Lint）・`template/qa/core-check.mjs`（ゲームの QA）・写しは `scripts/sync-template.mjs` | 新作は index.html に core:begin〜end を置き、toast・buzz・esc などは Core.* を使う（[game-dev.md](../routines/game-dev.md)「共通部品 game-core」） |
| ゲームの部品（カレンダー・実績・決まった乱数） | 手で写した画面・道具の関数が何通りにも分かれ、直しが届かない・決まった乱数が変わってその日の問題が人ごとに変わる | `template/parts/`・`scripts/check-parts.mjs`（check.sh と Lint）・写しは `scripts/sync-template.mjs` の migrateParts | 新作は近いゲームを写すとき part:<名前>:begin〜end の印のあいだを直さない（直すときは template/parts/ を直す） |
| 成績・お知らせ・長く遊んだら知らせる・文字の大きさ・音（ゲーム） | 文字の大きさがゲームごとにばらばら（154本が自前）・音を消せない・成績を同じ形で見られない・更新に気づかない・長く遊び続ける・写す部品に </script> があり写しが切れる | `template/kiroku/kiroku.js`・`template/a11y/a11y.html`（v9）・`scripts/check-kiroku.mjs`・`scripts/check-inline-blocks.mjs`・`scripts/check-a11y-block.mjs`（check.sh・Lint・Selftest）・Common check（kiroku:block）・写しは `scripts/sync-template.mjs`（migrateFs・migrateKiroku） | 新作は kiroku:begin〜end を置き、home() で Kiroku.note を呼ぶ（[game-dev-detail.md](../routines/game-dev-detail.md)「文字の大きさ・音・成績・お知らせ・長く遊んだら知らせる」） |
| CodeQL | AI が書いたコードの脆弱性（無料、公開リポジトリ）。`fail-on-alert: true` なら見つかったときに検査を失敗にして PR を止める（必須チェック codeql / analyze と組む） | `codeql.yml` | 呼び出し側の `languages`・`fail-on-alert` |
| CodeQL（ひな形） | ひな形（template/）の JavaScript の脆弱性を、全ゲームへ配る前に見つける（見つかれば PR を止める） | `codeql-self.yml`（`codeql.yml` を自分で呼ぶ） | なし |
| Secret scan | PR と main への push に入った秘密（gitleaks） | `secret-scan.yml` | 呼び出し側を入れる、★ Push protection |
| Game QA | ゲームをブラウザで自動で遊ぶ検査（PR と main。検査の名前 qa / qa を main の必須チェックに） | `game-qa.yml` | `template/.github/workflows/qa.yml`（呼び出し側）と、Actions「Add ruleset」で必須チェック |
| Core canary（試し） | 共通部品 game-core の core.js を直す PR で、1か所から読むゲーム（`scripts/core-remote.txt`）の QA をその PR の core.js で回す（壊すと全部が一度に壊れるので、マージの前に遊んで確かめる）。検査の名前 qa / qa | `core-canary.yml` | satou-aaaaa/game-core の `.github/workflows/qa.yml`（呼び出し側）。読むゲームの QA は `game-qa.yml` の「1か所から読む共通部品を置く」が公開中の core.js を置く |
| Node test | ブラウザの要らない Node.js のリポジトリ（言語の処理系など）のテストが落ちる・Node の保守が終わった版を使っている・依存に既知の脆弱性がある（npm audit、lock があるとき）（PR と main。検査の名前 qa / qa を main の必須チェックに） | `node-test.yml` | 呼び出し側（`uses: …/node-test.yml@main` のジョブ名 qa）と、Actions「Add ruleset」で必須チェック |
| 性質テスト（ゲーム） | でたらめな種・日付で問題を何百回も作って、壊れた字・NaN・重なる選び肢・答えが1つでない・同じ種で中身が変わる問題（決まった種の qa/run.mjs では出ない組み合わせ）。sandbox の ADR-0011 と同じ fast-check | `game-qa.yml` の「問題の作り方の性質テスト」（PR、data.js に make() があるゲームだけ）・`scripts/game-props.mjs`。見分けられるかは Selftest（`scripts/fixtures/props/`） | なし（共通部品なので全ゲームに届く） |
| 問題の日本語（ゲーム） | 条文のまま（「三月」＝3か月）・「〜ような」の「の」抜け・二重否定・閉じないかっこ・「すべて」の選び肢・正解と両立する選び肢（「取り消せる」と「1年たてば取り消せる」）。△ で長い文・漢字の続き・否定の問い・正解だけ長い | `game-qa.yml` の「問題の日本語」（PR、data.js か gen.js に make() があるゲーム）・`scripts/game-ja.mjs`。見分けられるかは `--self-test`（`scripts/check.sh`）。機械で見られない所は週1の [routines/game-ja.md](../routines/game-ja.md) | なし（共通部品なので全ゲームに届く） |
| おもしろさの数（ゲーム） | 簡単すぎ・単調：前の7日と同じ今日の問題・出ない種類・問題の少ない種類・作れる問題の数・正解の位置や長さの手がかり・上級が難しくない（どれも △。失敗にはしない） | `scripts/game-fun.mjs`・通しで遊ぶ `scripts/game-play.mjs`。見分けられるかは `--self-test`（`scripts/check.sh`）。遊んで直すのは週1の [routines/game-fun.md](../routines/game-fun.md)・台帳 `fun-review.md` | ルーティン（[routines.md](routines.md) の 11） |
| ESLint（ゲーム） | 書き間違えた変数（no-undef）・届かない行・同じキーの2回書きなど、遊ぶ前に止まる書き間違い。sandbox の `npm run lint` と同じ考え方。ほかのファイルで決めた名前（data.js・共通部品）は index.html が読むファイルから集める | `game-qa.yml` の「ESLint（警告だけ）」（PR）・`scripts/game-lint.mjs`。見分けられるかは Selftest（`scripts/fixtures/lint/`） | なし（共通部品なので全ゲームに届く） |
| ミューテーションテスト（ゲーム） | 検査の穴（data.js をわざと壊しても QA が通る所）。sandbox の weekly-mutation.yml と同じ Stryker。点数では落とさず、生き残りをジョブのまとめに出す | `mutation.yml`（週1と手で。呼ぶ側の `.github/workflows/mutation.yml`）。QA は `QA_DATA_ONLY=1` でブラウザを使わない検査だけで終わる形にする（見本 shindo-yomi） | 呼び出し側と、qa/run.mjs の `QA_DATA_ONLY` の1行 |
| CodeRabbit のレビュー（2人目の目） | 正しさ・要件の見落とし | 各リポジトリの `.coderabbit.yaml`、common.md「CodeRabbit のレビュー」 | `template/.coderabbit.yaml` を入れる、★ CodeRabbit のアプリ |
| /code-review（新しい文脈のレビュー） | CodeRabbit が付かない PR・判定ロジック・3ファイル以上の変更の見落とし | common.md「エージェントの使い方」 | なし |
| 2人目の確認（tenbin の論文問題・usotsuki-roppo の話） | 条文・判例の誤り | [repo-patrol.md](../routines/repo-patrol.md)、autonomy.md「確かめてから任せること」 | ラベル「確認済み」「satou確認」 |
| Auto merge | 検査が ✅ の PR だけを squash マージ（下書き・「自動マージしない」・`.github/`・フォーク・ブレーキ中・24時間に差し戻し2回は除く。`.github/` のものにはラベル「手でマージ」を付ける） | `automerge.yml` | 呼び出し側の `on.workflow_run.workflows` に検査の名前 |
| Dependabot の自動マージ | patch/minor だけ（メジャーは人） | `dependabot-automerge.yml`・`dependabot.yml` | ★「Allow auto-merge」と必須チェック（今は sandbox だけ） |
| 外の人の変更を入れない | satou-aaaaa 以外の Issue・PR の指示 | common.md「知らない人からの変更を入れない」 | ★ fork PR の Actions 承認 |

## 3. 公開後

| 仕組み | 見つけるもの | どこ | 立ち上げで要るもの |
| --- | --- | --- | --- |
| Post-deploy check（自動の差し戻し） | 公開したページの 404・JavaScript エラー → タグ last-good の版に戻す PR を自動マージ（点検の要るファイルは hold_paths で人へ。必須チェックがあれば recheck で検査を起こして待つ） | `post-deploy.yml`・`scripts/smoke.mjs` | 呼び出し側。最初の公開で last-good ができる |
| Staging（検証サイト） | 検証サイトへ出すときの、テストの失敗・検証の DB 以外を指す設定（名前が -stg で終わらない・env.staging が無い）・出したあと /api/health が答えない。毎週 DB を空にする | `staging.yml`・呼び出しは `template/docs/staging-workflow.yml`・鍵は `scripts/setup-service.mjs --staging`（`check-setup-service.mjs`） | 検証専用の Cloudflare アカウントの親の鍵（coedo-kit の環境 service-setup の `CF_STG_TOKEN_MAKER`・`CF_STG_ACCOUNT_ID`）。設計は coedo-kit の docs/design/0002-staging-sites.md |
| Site watch | 公開ページが 200 で開けない | `site-watch.yml` | 呼び出し側の `paths` |
| Lighthouse | 速さ・使いやすさの点数の低下 | `lighthouse.yml` | 公開後に1回測って `baseline` を置く |
| Link check | リンク切れ | `link-check.yml` | 呼び出し側の `files` |
| CI failure issue | main のワークフローの失敗 → ラベル `ci-failure` の Issue（成功で自動で閉じる。6時間ごとの見回りでも見る） | `ci-failure-issue.yml` | 呼び出し側の `workflows` に見張る名前を全部（1行で）。見回りの `schedule`（GITHUB_TOKEN で起こした実行は workflow_run を起こさないため） |
| CI failure sweep | 緑に戻ったのに開いたままの ci-failure の Issue（各リポジトリの見回りの schedule が GitHub の混雑で落ちたとき）→ そのリポジトリの見回りを workflow_dispatch で起こす | `ci-failure-sweep.yml`（このリポジトリの main への push と30分ごと）・`scripts/ci-failure-sweep.mjs` | 環境 template-sync の `TEMPLATE_SYNC_TOKEN` に全リポジトリの Actions: Read and write |

## 4. 定期（全体を見る）

| 仕組み | 見つけるもの | どこ | 立ち上げで要るもの |
| --- | --- | --- | --- |
| 週次まとめ Issue | 開いたままの PR・CI 失敗・Dependabot の更新待ち（監督・巡回が最初に読む） | `weekly-summary.yml`（月曜 06:17 JST）。全リポジトリを読む定期の検査（週次まとめ・成績表・CI時間）は `scripts/gh-api.mjs` で並べて読み、予算（BUDGET_SEC）で止まって Issue を必ず出し、予算の6割を超えたら ⏱ を出す。本文は `scripts/fit-body.mjs` で 65,536 字に収め、前の Issue は作ったあとに閉じる。形は `scripts/check-budgets.mjs`（Lint）が見る | `repos.txt` に全リポジトリ |
| ひな形を写す | ひな形（sw.js・setup.sh・transfer.js・depth.js・qa/*.mjs・見やすさの設定）の直しが、写し忘れで一部のゲームにしか届かない | `scripts/sync-template.mjs`（写す・`--check` でちがいを出す）。道具そのものは `scripts/check-sw-check.mjs`（Lint） | 新作は先に `template/sw.js` を写して `CACHE`・`SHELL` を書き、shared-workflows のルートで `node scripts/sync-template.mjs <ゲームのフォルダ>` を回す（無いファイルは作らない） |
| ひな形からのずれ | 全リポジトリにあるはずのファイル・AGENTS.md の節・共通部品の呼び出し・@main 以外や無い部品の呼び出し（新しい部品の配り忘れ） | `scripts/drift-check.mjs`（週次まとめの節）。ずれてよいものは `scripts/drift-allow.json` に理由つき。ヒント2・星の表示の見分け（`scripts/game-patterns.mjs`）の検査は `scripts/check-game-patterns.mjs`（Lint）。Link check が読み違える URL（すぐ後ろに全角の字）は `scripts/link-text.mjs`（ゲームの PR の QA と週次まとめ）、その検査は `scripts/check-link-text.mjs`（Lint）。Link check の時間切れだけなら警告にする判定は `scripts/check-link-check-judge.sh`（Lint）。Post-deploy check の「公開側の問題か」の判定は `scripts/check-post-deploy-judge.sh`（Lint） | `repos.txt` に全リポジトリ |
| 成績表 Issue とブレーキ | マージ数・壊れた割合・直るまでの時間。壊れた割合 30% 超・4件以上で「自動マージ停止: <repo>」Issue → Auto merge が止まる | `scorecard.yml`（月曜 04:07 JST）、autonomy.md「ブレーキ」 | `REPOS`、ラベル「成績表」「自動マージ停止」（Labels で揃う） |
| 不安定な検査 Issue | 3つ以上の別々の PR で落ちた検査 → 「不安定な検査: <repo>」（自動で開閉）→ 監督が担当へ1回渡す | `scripts/pr-quality.mjs`（成績表の中で動く）、supervisor.md 7b | 同上 |
| CI時間 Issue | CI の実行時間（遅い検査） | `ci-time-report.yml`（木曜 05:29 JST）、ルーティン CI の時間短縮 | `repos.txt` |
| Actions の無料枠 | 非公開リポジトリの Actions の使いすぎ（60% 超え・月末に使い切る見込み）。形の決まり（main への push で検査しない・下書きで回さない・定期は月100回まで・説明だけで出さない）は各サービスの `test/ci-budget.test.js` | `actions-usage.yml`（毎日 09:11 JST）・`scripts/actions-usage.mjs`、手順 [ci-budget.md](../routines/ci-budget.md)、検査は coedo-kit `testing/ci-budget.mjs` | ★ 環境 actions-usage の秘密 USAGE_TOKEN（Plan: Read） |
| 非公開リポジトリの CI が待ちのまま止まっていないかの見張り（Queue watch） | repos.txt の非公開リポジトリで、45分を超えて queued のままの実行があれば Issue「CI が待ちのまま（非公開リポジトリ）」（無くなれば閉じる）。PC が止まっていても動く公開リポジトリの Actions（無料）で30分ごと。PC ランナー待ちなら PAUSED・スリープ・WSL を先に見る | `queue-watch.yml`・`scripts/ci-queue.mjs`（`--self-test` は Lint）、手順 [ci-budget.md](../routines/ci-budget.md)「自前ランナー」 | 環境 template-sync の `TEMPLATE_SYNC_TOKEN` |
| 静かな故障の見張り（Health watch） | 全リポジトリ（非公開も）のワークフローで、一度も成功していない・定期なのに成功が止まった（決まった間隔の2倍＋6時間）・失敗にジョブが無い（支払い上限）・待ち行列のまま・自動で止められた・YAML の同じキーの重なり・前に直した形が他に残っている（`scripts/sibling-patterns.json`）→ Issue「健全性の見張り」（無くなれば閉じる）。読めなかったリポジトリは「確かめられなかった」に出す（問題なしにしない）。見張りの見張り：PC の `scripts/health-watch-pc.sh`（6時間ごと。動いた印 `health-ping.yml`）と Actions がお互いを36時間で見る | `health-watch.yml`（毎日 09:41・21:41 JST）・`health-ping.yml`・`scripts/health-watch.mjs`（`--self-test` は Lint）、手順 [health-watch.md](../routines/health-watch.md) | 環境 template-sync の `TEMPLATE_SYNC_TOKEN`（全リポジトリの Actions を読める）。PC は gh のログインと watchdog への1行（手順書） |
| 法令の改正の見張り | 有料サービス・会社HP・ゲームの「関係する法令」の改正（e-Gov 改正履歴）。法令と決めごとのぶつかりは、デザインドック・ADR の「関係する法令」の表を `design-doc.mjs` が見る（空・出典なし・ぶつかりの対応が薄いと落ちる） | `freshness.yml`（毎週）・`freshness.md`（サービスの行を含む）・`scripts/design-doc.mjs`（Design doc） | なし |
| 有料サービスの毎朝のお知らせ | 定額ワークフローの承認待ちの催促・定額評価の締切のお知らせが毎朝出るか（呼ぶ先が落ちていると job が赤） | `service-daily.yml`（毎日 08:13 JST）。呼ぶ先は各サービスの `POST /api/cron/daily`（teigaku-flow ADR-0001・teigaku-hyoka ADR-0007）。サービスを足したら matrix に1行 | 鍵なし |
| 有料サービスの roadmap の見張り（広い調査） | 各サービスの docs/roadmap.md の「次にやる」が5件より少ない・広い調査の記録が30日ない日を、毎日の回が最初に知る（AI なし）。広い調査の日は実装の代わりに競合・海外・法改正・使われ方を調べて項目を足す | `scripts/service-backlog.mjs`（Lint で `--self-test`）、routines/service-improve.md「広い調査」 | `scripts/service-backlog.mjs` の REPOS |
| 赤い検査の原因の取り出し | PR が赤のとき、失敗したジョブの `##[error]` の行だけを出す（トークン節約。AI なし） | `scripts/ci-errors.mjs`（Lint で `--self-test`）、routines/pr.md | なし |
| 外から届いた PR | satou-aaaaa でも bot でもない人の開いた PR → Issue「外部から届いた PR」（ラベル「外部PR」、自動で開閉）→ AI はこの Issue が開いているときだけレビューする | `external-prs.yml`（毎日 09:47・15:13 JST）。検索1回だけ | 無し（ラベルはワークフローが作る） |
| 研究の週次まとめ | 研究リポジトリ3つの1週間の動き（マージした PR・BACKLOG の済み・作業中・保留と再開の条件）→ Issue「研究の週次まとめ」（ラベル「研究まとめ」、前の週は閉じる） | `research-weekly.yml`（日曜 20:45 JST）・`scripts/research-weekly.mjs`（`--self-test` は Lint） | 研究リポジトリが公開で、docs/BACKLOG.md が決まりの形 |
| このリポジトリの定期実行の失敗 | 週次まとめ・CI時間・成績表・Lint が main で落ちた → ci-failure の Issue（次に成功したら6時間ごとの見回りが閉じる） | `watch-failures.yml`（中身は `ci-failure-issue.yml`） | なし |
| 研究の重い計算 | （見張りではなく実行の部品）研究の毎日の回（routines/research-loop.md）が起こす何百局の対戦・学習を Actions で回し、結果をブランチ research-results の runs/<name>/ に残す。今日の1件の選び方は `scripts/research-next.mjs`（Lint の `scripts/check-research-next.mjs` が見方を確かめる） | `research-run.yml`（各研究リポジトリの同名の呼び出しから。contents: write） | 研究リポジトリに呼び出しと `docs/BACKLOG.md` |
| 共通の点検（Common check） | 全リポジトリ（game・app）で、共通部品そのものが無い所（呼んでいない共通部品・無いファイル・一覧に無い公開リポジトリ・見やすさ・引き継ぎ）と、ホームの画面の決まりの違反（固定の部品で隠す・同じ入口が二重・スマホで押せる物が18を超える・はみ出し・名前の無いボタン）→ Issue「共通部品の抜け」「画面の決まりの違反」（無くなれば閉じる） | `common-check.yml`（毎日 7:43 JST）・`scripts/drift-check.mjs`（DRIFT_ONLY）・`scripts/ui-check.mjs --default`。決まりは [ui-rules.md](../routines/ui-rules.md) | ラベル「共通の点検」（ワークフローが作る） |
| 日付で落ちる QA（QA dates） | 月の初め・年の初めの日付でだけ落ちるゲームの QA（前の月の日がカレンダーに無い・今日の問題と検査の見本が重なる）。全ゲームを1週間で1周し、次の月の1日・次の1月1日の前の晩 23:59:30（日本時間）に時計をずらして main の QA を回す（途中で0時をまたぐ） → Issue「探索で見つけた不具合」（Game explore と同じ） | `qa-dates.yml`（毎晩 04:10 JST、libfaketime）。直し方は [game-explore.md](../routines/game-explore.md) | ラベル「探索の不具合」（ワークフローが作る） |
| 未知の不具合の探索（Game explore） | まだ知らない不具合（エラー・はみ出し・undefined/NaN の表示・壊れた記録・行き止まり・外への通信）を、種つきのでたらめ遊び（画面の大きさ・見やすさ・壊した記録・時計・保存失敗・読み直し・2つ目のタブ）で探す → 手順を短くした再現ファイル → Issue「探索で見つけた不具合」。直した不具合はゲームの `qa/repro/` に置き、Game QA が毎回 `--replay` で確かめる | `game-explore.yml`（水曜 03:21 JST）・`scripts/game-explore.mjs`・`game-qa.yml` の「直した不具合の再現」。直し方は [game-explore.md](../routines/game-explore.md) | ラベル「探索の不具合」（ワークフローが作る） |
| 古くなる情報の見張り（Freshness） | 学習ゲームの法律・税の金額・料金・制度・一覧が古くなる（見直しの日が来た・e-Gov 法令API v2 で法令の改正が公布・施行された）→ Issue「古くなる情報の見直し」（自動で開閉）→ 火曜の見直しの回が直す | `freshness.yml`（火曜 05:43 JST）・台帳 `freshness.md`・`scripts/freshness.mjs`。台帳の抜け（repos.txt の game が全部あるか）・形と見分け方は `--lint`・`--self-test`（Lint）。直し方は [freshness.md](../routines/freshness.md) | ルーティン（[routines.md](routines.md) の 9）、ラベル「情報の見直し」（ワークフローが作る） |
| Claude の新機能の見張り（Claude news） | Claude Code の新機能を見落とす → Issue「Claude Code の新機能（週次）」（自動で更新）→ 土曜の見直しの回が使い道を報告 | `claude-news.yml`（金曜 05:23 JST）・`scripts/claude-news.mjs`（形の検査は `--self-test`・Lint）。読み方は [routine-review.md](../routines/routine-review.md) の 9 | ラベル「Claude新機能」（ワークフローが作る） |
| Labels | 自動化が使うラベルの抜け | `labels.yml` | 呼び出し側を入れて1回動かす |
| Branch cleanup | 使い終わったブランチ | `branch-cleanup.yml` | `keep`（last-tell は qa-results・source-backup） |
| 監督の巡回（見回りの中で1日2回） | 失敗・止まったルーティンとスレッド、赤い PR、許可待ち、期限切れの約束。担当に直させ、satou さん本人のものだけ知らせる。状況ページを更新 | [supervisor.md](../routines/supervisor.md) | ルーティン（[routines.md](routines.md)）、状況ページの Artifact |
| 全リポジトリ・全プロジェクト巡回（平日） | 改善の種、新しいリポジトリ・プロジェクト | [repo-patrol.md](../routines/repo-patrol.md) | ルーティン、渡し先をメモリに |
| ルーティンとスキルの見直し（週1） | 手順書と実際のルーティンのずれ、採用されない提案係、古くなったベストプラクティス、対応漏れ | [routine-review.md](../routines/routine-review.md)、[agent-practices.md](../routines/agent-practices.md) | ルーティン |
| 再発防止の記録と点検 | 直しただけで終わった問題、残った対策、同じ種類の繰り返し（30日に2件以上） | common.md「問題が起きたら」、[incidents/](../incidents/README.md)、`scripts/check-incidents.mjs`（Lint）、`scripts/next-actions.mjs`（週次まとめ）、routine-review.md の 8b、スキル saihatsu-boushi | なし（incidents/ はこのリポジトリにある） |
| 約束の台帳 | 「あとで確かめる」のまま忘れた作業（監督が期限切れを催促） | common.md「対応漏れを防ぐ」、共有フォルダ `notes/todo.md` | 共有フォルダに todo.md |
| 節約モード | 利用上限での失敗が続く（提案・巡回を最小にする） | common.md「お金と利用枠」 | なし |

チェックではない共通部品: `template-sync.yml`（ひな形の共通部品を全ゲームへ PR で配る。毎晩1回（2:40）まとめて配る。main への push では配らない。sw.js を変えてゲームの automerge が止めた写す PR は、3時間ごとの merge が検査を全部見てマージする。環境「template-sync」の `TEMPLATE_SYNC_TOKEN`。無いあいだは何もしない。routines/game-dev.md「保存の読み直し」）、`changes-page.yml`（マージした PR の題から遊ぶ人向けの更新情報ページを作る。呼び出し側の `app_name`・`ignore_paths`）、`fetch-page.yml`（クラウドから開けないページを Actions から読む。このリポジトリで workflow_dispatch。[known-limits.md](../routines/known-limits.md)）、`create-repo.yml`（新作のリポジトリを公開で作り、Pages とルールセットも入れる。`private` で非公開の商用アプリ用（Pages なし）。このリポジトリで workflow_dispatch。鍵は環境 repo-create の REPO_CREATE_TOKEN ★。[onboarding.md](../routines/onboarding.md) 手順0）、`add-ruleset.yml`（あるリポジトリの main にルールセットだけを入れる。もうあれば何もしない。同じ鍵。onboarding.md 手順5）。

★ は satou さん本人の画面操作（onboarding.md の 5）。

## 立ち上がったかの確かめ方

1. 各リポジトリで、下書き PR を1本出して QA・Secret scan・CodeRabbit のレビューが付くのを見る（付かなければアプリの対象を確かめる）。
2. 検査が ✅ になった PR が Auto merge でマージされ、公開後に Post-deploy check が緑になり、タグ last-good ができる。
3. このリポジトリで Weekly summary・Scorecard・CI time report を workflow_dispatch で1回ずつ動かし、Issue ができる（Scorecard の手動実行は自動判定で止められることがある。そのときは月曜の定期実行を待つ）。
4. 監督のルーティンを1回動かし、状況ページに各ルーティンの最後の実行が出る。
