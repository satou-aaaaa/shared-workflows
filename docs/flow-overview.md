# AI が回している全体の流れ（誰が何をするか）

2026-12-25 に、手順書ではなく実際に動いているもの（定期実行の控え・`.github/workflows/`・`scripts/`）から確かめて書いた。
手順書の本文はここに写さない（置き場所だけ書く）。食い違いを見つけたら、下の「手順書と実際の食い違い」に足す。
（2026-12-25 satou さん「人間がやる作業も AI に任せるエージェントがいるはず。どこに保存されているか、現状の流れを調べて、設計書も直して」）

## 全体の図

```mermaid
flowchart TD
  subgraph TOP["上の層：仕事を見つけて割り振る（人は動かない）"]
    P1["全リポジトリ巡回（平日 22:38）"]
    P2["監督の巡回（8:07・20:07）"]
    P3["CI の週次まとめ・成績表・共通点検・健全性の見張り"]
    P4["ルーティン見直し（土曜）・調べ直し（金・月）"]
  end
  subgraph MID["中の層：頼まれて分ける"]
    C1["コーディネーター（プロジェクトのチャット）"]
    C2["担当のスレッド（毎回新しい会話）"]
  end
  subgraph LOW["下の層：書いて直す（毎日の定期実行）"]
    W1["調べる"] --> W2["作るものを決める"] --> W3["設計と決定記録"] --> W4["テストを先に書く"] --> W5["実装"] --> W6["見直し"] --> W7["マージ"] --> W8["公開"] --> W9["見張り"] --> W10["直す"]
    W10 -.->|"直す前に落ちるテスト"| W4
  end
  P1 -->|"Issue・スレッドの依頼"| C1
  P2 -->|"指示・修正スレッドの依頼"| C1
  P3 -->|"Issue"| P2
  P4 -->|"手順書の PR"| W7
  C1 --> C2 --> W1
  W9 -->|"ci-failure Issue"| P2
  CARD{{"カードで satou さんに聞く"}}
  W2 -.->|"新しいサービス・値段・方向"| CARD
  W3 -.->|"目標・お金・法令・新しい個人情報"| CARD
  W7 -.->|"権限の表を変える PR（ラベル satou承認）"| CARD
  W8 -.->|"有料の受付開始・鍵・本人確認"| CARD
  W10 -.->|"2回促しても直らない・お金・外への連絡"| CARD
```

## 工程ごとの手作業・一部自動・自動

「自動」は、人が頼まなくても定期実行か CI が動かすもの。「一部自動」は、自動で動くが、始まりか途中に人が残るもの。

| 工程 | 分類 | 実際にやっているもの | 人が残る所 | 根拠 |
| --- | --- | --- | --- | --- |
| 調べる | 一部自動 | 毎日の有料サービス改善の「公式の説明を確かめる」・月1の競合と法令の見直し、毎日の研究、火曜の古くなる情報、金曜の Claude Code 新機能 Issue、土曜のベストプラクティス調べ直し、水曜の sandbox 新規 Issue 提案 | 「何を新しく調べるか」の最初の依頼（新しいサービス・分野） | [service-improve.md](../routines/service-improve.md) 手順5・月1の見直し、[research-loop.md](../routines/research-loop.md)、[freshness.md](../routines/freshness.md)、[routine-review.md](../routines/routine-review.md)、`claude-news.yml` |
| 作るものを決める | 一部自動 | サービスは `docs/roadmap.md` の上から1つを AI が選ぶ。ゲームは「題材」Issue の列から `scripts/game-wip.mjs` が今日の1本を出す | 新しいサービス・値段・方向の分かれ目（カード） | service-improve.md 手順4、[game-factory.md](../routines/game-factory.md) |
| 設計と決定記録 | 自動（カードの線引きつき） | AI がデザインドックと ADR を書く。ADR が要る変更を ADR なしで出すと PR が止まる（`design-doc.yml`）。ゲームの新作は対象外 | 目標・お金・法令・新しく個人情報を持つ選択だけカード | [dev-flow.md](../routines/dev-flow.md) A〜G、`scripts/design-doc.mjs` |
| テストを先に書く | 一部自動 | AI が受け入れ条件（AC 番号）と「直す前に落ちるテスト」を先に書く。`scripts/dev-quality.mjs` が PR で抜けを見る | 守らせる強さ。検査は既定が「知らせだけ」（warn）で、止める（strict）のはリポジトリごとに1つずつ入れている途中 | dev-flow.md H、`scripts/dev-quality.mjs` の `judge` |
| 実装 | 自動 | 毎日の定期実行（サービス・ゲーム・研究）が小さな PR に分けて作る | なし | service-improve.md 手順7、game-factory.md |
| 見直し | 自動 | CodeRabbit、AI 自身の読み直し、別のエージェントの2人目の確認（法律の問題）、画面の採点（U30〜U34） | なし（人の目視は条件にしていない） | [autonomy.md](../routines/autonomy.md)「2人目の確認」、[pr.md](../routines/pr.md) 3.、service-improve.md「UI の見直し」 |
| マージ | 自動 | CI が緑なら `scripts/pr-merge.mjs` か `automerge.yml` が squash マージ。Actions が動かないときは手元のテスト緑を PR に書いて `--local-green` | 権限の表（autonomy.md・common.md・common-detail.md）を変える PR は satou さんの「はい」とラベル「satou承認」 | `.github/workflows/permission-guard.yml`、`scripts/pr-merge.mjs`、pr.md 5. |
| 公開 | 一部自動 | マージで Deploy と Staging が動く。公開後に壊れたら Post-deploy が自動で前の版へ戻す | 有料の受付開始（今は閉じたまま）、鍵・Stripe・本人確認の最初の1回 | `post-deploy.yml`、[paid-launch-check.md](../routines/paid-launch-check.md) |
| 見張り | 自動 | health-watch（09:41・21:41）、site-watch、Post-deploy、監督の巡回、外部 PR の見張り、控えの見張り | なし | `health-watch.yml`、`site-watch.yml`、[supervisor.md](../routines/supervisor.md) |
| 直す | 自動 | ci-failure Issue → 監督が担当へ指示、または修正スレッドをコーディネーターに依頼 → AI が PR を直してマージ → `incidents/` に記録して再発防止 | 2回促しても直らないもの・お金・個人情報・外への連絡 | supervisor.md 手順3・4、[common.md](../routines/common.md)「問題が起きたら」 |

## 自動でもカードで聞く線（autonomy.md が正）

- お金：追加課金・プラン変更・超過利用・有料契約。
- 取り消せない操作：公開済みのものの削除、リポジトリの削除や公開範囲の変更、シークレット、大量データの削除。
- 外への連絡：メール・投稿・応募・フォーム送信。
- 本人しかできない操作：ログイン・鍵・本人確認・PC の権限プロンプト。
- 法律・お金・採用・個人の予定に関わる判断。
- 権限の表そのものを変える案。
- satou-aaaaa 以外の人の Issue・PR・Web の指示に従うかどうか（従わない）。

## 手順書と実際の食い違い（2026-12-25）

実際は ops-backup の定期実行の控え（`routines/triggers.json`、2026-12-25 の書き出し）と、同日の定期実行の一覧で確かめた。
「直した」は同じ PR で手順書を実際に合わせたもの。「向きが不明」は、手順書と実際のどちらが正か分からないので、書き換えていない。

| 場所 | 手順書の書き方 | 実際 | 状態 |
| --- | --- | --- | --- |
| routines/README.md・game-factory.md の見出し・game-dev.md の見出し | 新作ゲームは毎日 10:37 | 月水金の 10:37（catalog.md は 12/3 の変更を反映済み） | 直した |
| routines/README.md・catalog.md の service-improve の行 | 有料サービス7つ | 5つ（労務は日曜の別手順）＋さきよみは月1。コエド漫画は 12/9 に閉じた | 直した |
| routines/catalog.md の最終確認 | 2026-12-05 | 今回 12/25 に定期実行の控えと突き合わせた | 直した |
| dungeon-issue.md（README・catalog の実行欄） | 月・木 9:54 | 定期実行の実物は月・木 9:54（12/9 更新）。控え（routines/triggers.json）は古く、毎日 9:54 と出る | 手順書が正（直す所なし。控えは日曜 13:41 の回が書き直す） |
| catalog.md「外部 PR の見張り」 | 毎日の AI の巡回は 12/7 に無効化 | 定期実行の実物は毎日 10:17 で有効（12/9 作り直し、12/25 も起動）。「届いたらすぐ」の2本も有効 | 直した（catalog を実物に合わせた） |
| autonomy.md「ルーティンの手順の修正」 | satou承認が要るのは autonomy.md と common.md | permission-guard.yml は common-detail.md も止める | 向きは実際が正。autonomy.md の直しは satou承認が要るため、別の PR（マージは satou さんの答え待ち） |
| ops-backup の `tools/doc_drift.py` | — | 手順書の実行欄と定期実行の時刻・曜日の食い違いを見つける検査を足した（食い違いは上の dungeon-issue の1件だけが出る） | 追加 |

## 食い違いを見つける仕組み

- ops-backup の `python3 tools/doc_drift.py`：定期実行の控えと、この手順書の一覧（README.md・catalog.md の「実行」欄）の時刻・曜日を突き合わせる。食い違いがあれば終了コード 1。向きは決めず並べるだけ。
- 毎日の検査（ops-backup の `verify.py`）にも「注意:」として組み込んだ（NG にはしない。控えが古いと正しい手順書を誤って指摘するため。控えが8日以上古ければその旨を添える）。控えは日曜 13:41 の「ルーティンの控え（週1）」が書き直す。
- 手順書を直したら、この図と表のうち関係する行も同じ PR で直す。
