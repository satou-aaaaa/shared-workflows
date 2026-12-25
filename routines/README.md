# routines/ — Claude ルーティンの手順書

ルーティンのプロンプトは次の1行だけにする（`<名前>` はこの表のファイル名）。

> satou-aaaaa/shared-workflows を `git clone --depth 1` し（あれば pull）、`routines/common.md` と `routines/<名前>.md` を読んで、その手順どおりに1回実行してください。読めない場合は何もせず、その旨だけ報告してください。

| ファイル | ルーティン | 実行 |
| --- | --- | --- |
| [common.md](common.md) | すべてのルーティンの共通のきまり | — |
| [autonomy.md](autonomy.md) | 任せる範囲の表（聞かずにやってよいこと・聞くこと・ブレーキ） | — |
| [STYLE.md](STYLE.md) | 手順書の書き方（どの AI でも人でも同じ結果になる形） | — |
| [tool-map.md](tool-map.md) | Claude 専用の道具の置き換え表（ほかの AI・人が手順書を使うとき） | — |
| [without-claude.md](without-claude.md) | Claude が使えないときの運転マニュアル（止まるもの・週1の確認・ほかの AI・戻ったとき） | 使えないとき |
| [known-limits.md](known-limits.md) | つまずき台帳（クラウドから開けないサイト・GitHub や claude.ai の道具でできないこと・回り道）。試す前に見る | — |
| [events.md](events.md) | 巡回より受信（起きたことを知らせで受ける形の早見表）。定期の見回りを作る前に読む | — |
| [parallel.md](parallel.md) | 並列で進めるとき（分けてよいか・worktree・合わせ方） | — |
| [../docs/flow-overview.md](../docs/flow-overview.md) | AI が回している全体の流れ（上の層・中の層・下の層、工程ごとの手作業・自動、カードで聞く線、手順書と実際の食い違い） | — |
| [dev-flow.md](dev-flow.md) | ソフトウェア開発の流れ（新しいシステムはデザインドックから。ADR・道具 `scripts/design-doc.mjs`） | 新しいシステム・大きな機能を作るとき |
| [pr.md](pr.md) | PR の手順（push 前・PR・CI・コンフリクト・マージ・公開の確認）。全リポジトリ共通 | — |
| [../bootstrap/](../bootstrap/README.md) | 全部を立ち上げ直す手順（ルーティンの定義・チェック機構・プロジェクト指示・メモリ・スキル） | — |
| [catalog.md](catalog.md) | 繰り返しの作業すべての一覧（ほかの場所にある手順書・CI・スキルも含む） | — |
| [agent-practices.md](agent-practices.md) | エージェント利用のベストプラクティスの台帳（取り入れたもの・出典・見直しの記録） | — |
| [project-practices.md](project-practices.md) | 各プロジェクトの進め方の台帳（分野ごとのベストプラクティス・各プロジェクトの状況・見直しの記録） | — |
| [supervisor.md](supervisor.md) | 監督エージェントの巡回 | 休止（見回りが 2026-12-08 から無効。一部は repo-patrol.md 4b が代行） |
| [repo-patrol.md](repo-patrol.md) | 全リポジトリ・全プロジェクト巡回と改善提案 | 平日 22:38 JST |
| [routine-review.md](routine-review.md) | ルーティンとスキルの定期見直し（エージェント利用のベストプラクティスの調べ直しと、各プロジェクトの進め方の見直しを含む） | 週1（土曜 9:53 JST） |
| [game-feedback.md](game-feedback.md) | ゲームの感想を読んで直す（Issue フォーム「感想」。感想が無い週も1つ直す） | 週1（日曜 10:41 JST） |
| [x-account.md](x-account.md) | X（@coedogameclub）の運用（次の1週間ぶんを予約投稿。Chrome が要る） | 週1（土曜 10:47 JST） |
| [game-dev.md](game-dev.md) | ゲームを作る・1本磨く（要点。表・研究・詳しい注意は [game-dev-detail.md](game-dev-detail.md)） | 磨くのは週1（水曜 10:17 JST）・新作は game-factory.md の毎日の回 |
| [game-factory.md](game-factory.md) | 新作ゲームを週3本進める（候補の列・同時2本まで・最新のひな形から） | 月水金 10:37 JST |
| [research-loop.md](research-loop.md) | 研究を毎日1件ずつ進める（ボードゲーム AI の研究リポジトリ3つを日替わり・一覧 docs/BACKLOG.md・重い計算は research-run.yml） | 毎日 14:23 JST |
| [service-improve.md](service-improve.md) | 有料サービス5つを日替わりで1つずつよくする（各 docs/roadmap.md の上から1つ・日曜は労務＝roumu-improve.md・毎月1〜7日の回は見直し） | 毎日 13:47 JST |
| [freshness.md](freshness.md) | ゲームの古くなる情報の見直し（台帳は ../freshness.md、見張りは Freshness が火曜 05:43 JST に Issue へ） | 週1（火曜 10:43 JST） |
| [game-fun.md](game-fun.md) | ゲームのおもしろさの見直し（AI が2本遊び、簡単すぎ・単調な所を直す。台帳は ../fun-review.md） | 週1（月曜 15:47 JST） |
| [ci-speedup.md](ci-speedup.md) | CI の時間短縮（集計は CI time report が木曜 05:29 JST に Issue「CI時間」へ） | 週1（木曜 10:26 JST） |
| [onboarding.md](onboarding.md) | 新しいリポジトリ・プロジェクトの受け入れ（巡回の新規検出や satou さんの連絡から呼ぶ） | 増えたとき |
| [dungeon-issue.md](dungeon-issue.md) | ダンジョンボドゲ issue 自動対応 | 月・木 9:54 JST |
| [last-tell-backup.md](last-tell-backup.md) | LAST TELL ソースの控え（source-backup ブランチへ） | 週1（日曜 8:52 JST） |

sandbox のルーティン（Issue/PR定期対応・運用エージェント・新規Issueの提案）の手順は satou-aaaaa/sandbox の `docs/routines/` にあり、共通のきまりはここの `common.md` を使う。
個人情報を扱うルーティン（転職・お礼メールなど）の手順は、公開リポジトリであるここには置かない。
