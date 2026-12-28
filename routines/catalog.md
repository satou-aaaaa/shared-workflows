# 繰り返しの作業の一覧（どこに手順書があるか）

satou さんのところで繰り返し行われる作業を1か所に並べた表。手順の中身はここに書かず、置き場所だけを書く（手順の本文は1か所だけに置く）。
新しいルーティン・定期の CI・決まった手順のスキルを作ったら、同じ PR でこの表に1行足す。止めたら消す。
ルーティンとスキルの定期見直し（[routine-review.md](routine-review.md) の A）が、毎週 list_triggers とこの表を突き合わせる。

最終確認: 2026-12-25（定期実行の控え routines/triggers.json と時刻・曜日を突き合わせた。食い違いは [docs/flow-overview.md](../docs/flow-overview.md)）

## Claude のルーティン（手順書がこのリポジトリにあるもの）

プロンプトは [README.md](README.md) の1行。手順を直すときはこのフォルダへの PR。

| 作業 | 手順書 | 実行 |
| --- | --- | --- |
| 監督の巡回 | [supervisor.md](supervisor.md) | 休止（見回りの定期実行が 2026-12-08 から無効。期限切れの対策と CI 失敗の依頼だけ repo-patrol.md 4b が代行） |
| 全リポジトリ・全プロジェクト巡回 | [repo-patrol.md](repo-patrol.md) | 平日 22:38 JST |
| ルーティンとスキルの定期見直し（G：トークン節約の点検 [token-check.md](token-check.md)） | [routine-review.md](routine-review.md) | 土曜 9:53 JST |
| CI の時間短縮 | [ci-speedup.md](ci-speedup.md) | 木曜 10:26 JST |
| ゲームの感想を読んで直す | [game-feedback.md](game-feedback.md) | 日曜 10:41 JST |
| ゲームを作る・1本磨く | [game-dev.md](game-dev.md) | 磨くのは水曜 10:17 JST・新作は下の毎日の回 |
| 新作ゲームを週3本進める（同時2本まで） | [game-factory.md](game-factory.md) | 月水金 10:37 JST（2026-12-03 トークン節約で毎日から変更） |
| X（@coedogameclub）の運用 | [x-account.md](x-account.md) | 土曜 10:47 JST |
| ダンジョンボドゲ issue 自動対応（てつみくんの提案は基本入れる） | [dungeon-issue.md](dungeon-issue.md) | 月・木 9:54 JST（毎回新しい会話。2026-12-06 にこのプロジェクトで作り直した。12-09 トークン節約で毎朝から変更） |
| 労務の義務パックをよくする（やることの一覧の上から1つ実装・毎月1〜7日の回は見直し） | [roumu-improve.md](roumu-improve.md) | 日曜 13:47 JST（service-improve の日曜の回。12-09 トークン節約で毎日 14:47 の定期実行は止めた） |
| 有料サービス5つを日替わりで1つずつよくする（各 docs/roadmap.md の上から1つ実装・日曜は労務・毎月1〜7日の回は競合の見直し） | [service-improve.md](service-improve.md) | 毎日 13:47 JST（毎回新しい会話） |
| LAST TELL ソースの控え | [last-tell-backup.md](last-tell-backup.md) | 日曜 8:52 JST |
| sandbox Issue/PR定期対応（kensetsu-kyoka-toolkit） | [sandbox-issue-pr.md](sandbox-issue-pr.md) | 月曜 4:35 JST |
| 研究を毎日1件ずつ進める（carcassonne・gem-merchant・isle-routes の研究を日替わり） | [research-loop.md](research-loop.md) | 毎日 14:23 JST（重い計算は各リポジトリの research-run.yml） |
| ゲームの日本語の読み合わせ（問題文・選び肢・ヒント。台帳 `ja-review.md` の古い順に5本） | [game-ja.md](game-ja.md) | 金曜 10:33 JST |
| ゲームのおもしろさの見直し（AI が2本遊び、簡単すぎ・単調な所を1つずつ直す。台帳 `fun-review.md`・数は `scripts/game-fun.mjs`） | [game-fun.md](game-fun.md) | 月曜 15:47 JST |
| ゲームの古くなる情報の見直し（法律・税の金額・料金・制度・一覧。Freshness の Issue を読む） | [freshness.md](freshness.md) | 火曜 10:43 JST |
| 新しいリポジトリ・プロジェクトの受け入れ | [onboarding.md](onboarding.md) | 増えたとき |

## Claude のルーティン（手順書がほかにあるもの）

| 作業 | 手順書 | 実行 |
| --- | --- | --- |
| sandbox 新規Issueの提案 | satou-aaaaa/sandbox `docs/routines/weekly-issue-proposal.md` | 水曜 13:47 JST（11/10・11/17 の 8:47 が利用上限で続けて落ちたため 11/21 に移した） |
| 見回り（監督の巡回・面接の前後。カンバンへの集約は 2026-11-05 から休止） | このプロジェクトの共有フォルダ `board/patrol.md` | 休止（定期実行は 2026-12-08 から無効） |
| 見回りの届き先を新しいスレッドに替える | このプロジェクトの共有フォルダ `board/patrol-weekly-reset.md` | 月曜・木曜 7:47 JST（木曜は 2026-12-03 から） |
| カンバンの頼みごとを片付ける | このプロジェクトの共有フォルダ `board/app-requests.md` | アプリでの答え・依頼のたび（ops-backup の app-inbox への push が合図）。GitHub の合図は Web の画面でしか付けられず、付くまでは見回り（8:07・20:07）が拾う（11/5 の1週間の振り返り：取りこぼし0） |
| 週1の開発レポート | このプロジェクトの共有フォルダ `dev-report/README.md` | 月曜 7:13 JST |
| claude.ai の中身の控え（全ルーティンの定義・自作スキル・satouさんのボード（カンバン）と、全プロジェクトの指示・メモリ・共有フォルダ） | satou-aaaaa/ops-backup（非公開）`README.md` | 毎日 9:17 JST（ルーティンの定義は日曜。ほかのプロジェクトは各プロジェクトが日曜に） |
| 個人の作業（朝のタスク整理・転職・動画・連載など） | 各プロジェクトの共有フォルダかプロンプト内 | — |

カンバンの自動改善（`board/improve.md`、毎日 11:23）は 2026-11-05 に止めた（satou さん「カンバンは今は使っていない」）。戻すときは定期実行を有効にし、この表に行を戻す。

個人情報を扱う作業の手順は、公開リポジトリであるここには置かない（名前と置き場所も書かない）。
1回だけの確認（send_later の「〇〇の確認」）は表に載せない。

## Claude を使わずに CI で動くもの

| 作業 | 置き場所 | 実行 |
| --- | --- | --- |
| 週次まとめ Issue（開いた PR・CI 失敗・次にやること・再発防止の残った対策と繰り返し・ひな形からのずれ） | このリポジトリ `weekly-summary.yml`（ずれは `scripts/drift-check.mjs`） | 月曜の朝 |
| 共通の点検 Issue（共通部品の抜け・画面の決まりの違反。全リポジトリのホームを測る） | このリポジトリ `common-check.yml`（`scripts/drift-check.mjs`・`scripts/ui-check.mjs`。決まりは [ui-rules.md](ui-rules.md)） | 毎日 7:43 JST |
| 控えの見張り（毎朝の書き出しが止まったら Issue。Claude が止まった合図） | satou-aaaaa/ops-backup（非公開）`watch.yml` | 毎日 12:23 JST |
| CI時間 Issue | このリポジトリ `ci-time-report.yml` | 木曜 05:29 JST |
| 非公開リポジトリの Actions の無料枠の見張り Issue「Actions の無料枠」（60% 超え・月末に使い切る見込み。直し方は [ci-budget.md](ci-budget.md)） | このリポジトリ `actions-usage.yml`（`scripts/actions-usage.mjs`。公開リポジトリなので枠を使わない） | 毎日 09:11 JST |
| 非公開リポジトリの CI が45分以上 queued のままの見張り Issue「CI が待ちのまま」（PC のランナー停止・PAUSED の付けっぱなし・支払い上限を早く知る。直し方は [ci-budget.md](ci-budget.md)「自前ランナー」） | このリポジトリ `queue-watch.yml`（`scripts/ci-queue.mjs stuck --private`） | 30分ごと |
| 全リポジトリのワークフローが静かに止まっていないかの見張り Issue「健全性の見張り」（一度も成功していない・定期なのに成功が止まった・支払い上限・待ち行列・同じキーの重なり・横展開漏れ。直し方は [health-watch.md](health-watch.md)） | このリポジトリ `health-watch.yml`（`scripts/health-watch.mjs`）と PC の `scripts/health-watch-pc.sh`（お互いを見張る。動いた印は `health-ping.yml`） | 毎日 09:41・21:41 JST（PC は6時間ごと） |
| 個人データの漏えいの疑い・サービスの障害が起きたときの手順（法令の期限：速報3〜5日・確報30日。お客様への連絡の雛形つき。[incident-response.md](incident-response.md)） | このリポジトリの手順書（定期実行は無い。見つけた人が読む） | 起きたとき |
| 有料サービスの公開前・月1の運用の点検（法令・Stripe の再試行・メールの認証・目標の数字・Workers の運用。[paid-launch-check.md](paid-launch-check.md)） | このリポジトリの手順書（定期実行は無い。公開前に読む。公開後は service-improve の月1の回） | 公開前・月1 |
| 本番に出した版が壊れていたときの戻し方（revert の PR が基本・Workers のロールバックは急ぐとき・D1 の形を変えた版は戻さない。[rollback.md](rollback.md)） | このリポジトリの手順書（定期実行は無い。壊れたときに読む） | 起きたとき |
| 有料サービスの毎朝のお知らせ・データ削除の掃除を呼ぶ（定額ワークフローの催促・定額評価の締切・さきよみとコエド漫画の退会後30日の削除。各サービスの POST /api/cron/daily） | このリポジトリ `service-daily.yml`（公開リポジトリなので枠を使わない。Cloudflare の定期実行の枠も使わない） | 毎日 08:13 JST |
| Claude Code の新機能の一覧 Issue「Claude Code の新機能（週次）」（公式 changelog の Added を直近9日ぶん。読むのは週次の見直しの回 [routine-review.md](routine-review.md) の 9） | このリポジトリ `claude-news.yml`（`scripts/claude-news.mjs`。公開リポジトリなので枠を使わない） | 金曜 05:23 JST |
| 古くなる情報の見張り Issue（台帳 `freshness.md`、e-Gov 法令API v2 の改正履歴） | このリポジトリ `freshness.yml` | 火曜 05:43 JST |
| 研究の週次まとめ Issue（研究リポジトリ3つのマージした PR・BACKLOG の済み/作業中/保留。前の AI の回は 2026-12-07 に無効化） | このリポジトリ `research-weekly.yml`（`scripts/research-weekly.mjs`） | 日曜 20:45 JST |
| 外から届いた PR の見張り Issue（satou-aaaaa でも bot でもない人の開いた PR。あれば Issue「外部から届いた PR」、無くなれば閉じる。レビューは見回り（[supervisor.md](supervisor.md) の 3）が頼むスレッド。AI の毎日 10:17 JST の巡回と「PR が届いたらすぐ」の起動は、12-09 に作り直されて有効（2026-12-25 に定期実行の実物で確認）。この Issue はそれと併せて拾い漏れを防ぐ） | このリポジトリ `external-prs.yml` | 毎日 09:47・15:13 JST |
| でたらめに遊んで未知の不具合を探す Issue（15本ずつ。直し方は [game-explore.md](game-explore.md)） | このリポジトリ `game-explore.yml`（道具は `scripts/game-explore.mjs`） | 水曜 03:21 JST |
| 成績表 Issue | このリポジトリ `scorecard.yml` | 月曜 04:07 JST（週次まとめと2時間ずらす） |
| 死活監視・Lighthouse・リンク切れ・ブランチ片付け・ラベル・CodeQL | 各リポジトリの `.github/workflows/`（中身はこのリポジトリの共通部品） | 毎日〜週1 |
| CI 失敗 Issue・自動マージ・更新情報・公開後の確認 | 同上 | PR・push のたび |
| 共通部品の試運転・権限の表の見張り | このリポジトリ `selftest.yml`・`permission-guard.yml` | PR のたび |
| カルカソンヌ自己対戦 | carcassonne-research `selfplay.yml` | 6時間ごと |
| 研究の重い計算（何百局の対戦・学習） | このリポジトリ `research-run.yml`（各研究リポジトリの同名の呼び出しから） | 研究の毎日の回が起こすとき |
| LAST TELL 自動対戦 | last-tell `playthrough.yml` | 毎日 3:00 JST |
| sandbox のバックアップ・法令の見張り・夜間検査・ミューテーション | sandbox `backup.yml`・`law-watch.yml`・`nightly.yml`・`weekly-mutation.yml` | 定期 |

## 人やエージェントが毎回同じ手順で行う作業（スキル・決まり）

| 作業 | 手順書 |
| --- | --- |
| 新しいシステム・大きな機能を作る（デザインドック → ADR → 小さな PR）・大事な決めごとを ADR に残す | [dev-flow.md](dev-flow.md)、スキル design-doc。道具は `scripts/design-doc.mjs`、検査は共通部品 `design-doc.yml`（PR のたび。ADR の書き換え・ADR が要る変更の抜けも止める。テストから作る開発は `scripts/dev-quality.mjs`） |
| コードを整える（リファクタリング）・直しの試験が直す前に落ちたかの確認・アジャイルの手法の表 | [dev-flow.md](dev-flow.md) の K・L、毎日の改善 [service-improve.md](service-improve.md)。道具は `scripts/refactor-scan.mjs`・`scripts/red-first.mjs` |
| PR を作る・CI を通す・コンフリクトを直す・マージする・公開を確かめる | [pr.md](pr.md)（共通スキル「PR の手順」もこれを読む）。リポジトリだけの決まりは各 `CLAUDE.md` と `.claude/skills/steward/`（今は carcassonne-research） |
| CI が赤のとき・CodeRabbit のレビュー | [common.md](common.md) の「CI が赤のとき」「CodeRabbit のレビュー」 |
| LAST TELL の更新（index.html の作り直し・公開） | last-tell `README.md`、スキル last-tell-release-check |
| tenbin の作り直し・論文問題の追加 | tenbin `CLAUDE.md`、スキル add-ronbun-questions |
| カンバン（local-kanban）を直す | local-kanban `AGENTS.md`（データ側の `local-board/kanban.html` もそろえる） |
| 単体HTMLアプリの画面点検 | スキル law-app-ui-check。数で見る部分は共通部品 `ui-check.yml`（PR のたび） |
| ページを目的ごとに画面に分ける（ペライチにしない） | スキル page-split。部品 `template/screens/screens.js`（ゲームは `Core.screens`）、数で見る部分は `ui-check.yml`（U10〜U12） |
| LAST TELL の演出の提案 | スキル last-tell-proposal-demo |
| 合成音声の掛け合い解説動画を作る（量産判定の対策・冒頭30秒・終了画面） | [explainer-video.md](explainer-video.md)。台本テンプレ・使い回し検査・組み立て・判定の道具はプロジェクトの共有フォルダ `youtube/tools/` |
| 聞くか聞かないかの判断 | [autonomy.md](autonomy.md) |
| できないと分かっている操作の回り道（クラウドから開けないページは `fetch-page.yml`） | [known-limits.md](known-limits.md) |
| 定期の見回りを作る前に、イベントで受けられないか見る | [events.md](events.md) |
| 作業を並列に分ける・合わせる | [parallel.md](parallel.md) |
| Claude が使えないときの運転（週1の確認・ほかの AI で動かす） | [without-claude.md](without-claude.md)・[tool-map.md](tool-map.md)・`scripts/next-actions.mjs` |
| 各プロジェクトの進め方の見直し（分野のベストプラクティス） | [project-practices.md](project-practices.md)（土曜の見直しの F が1プロジェクトずつ） |
