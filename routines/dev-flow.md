# ソフトウェア開発の流れ（新しいシステム・大きな機能を作るとき）
<!-- style: v1 -->

（2026-12-08 satou さん「実際にソフトウェア開発をするって時のフローを、整理してほしい」「新しくシステム作るとき、とりあえずデザインドック作ってみましょうか」「デザインドックの仕組み自体を自動化」）

## 目的

新しいシステム（商用のサービス・道具・アプリ）や大きな機能を、コードより先に **デザインドック**（設計の文書）で考えをそろえてから作る。
決めたことは **ADR**（決めたことの記録）に1件1ファイルで残し、あとから「なぜこうしたか」を誰でも読めるようにする。
ゲームの新作は [game-dev.md](game-dev.md)・[game-factory.md](game-factory.md) の流れ（体験目標と題材 Issue）で進め、ここは使わない。

## 使う道具

- `scripts/design-doc.mjs`（このリポジトリ）：デザインドック・ADR をひな形から作る（`new`・`adr`）、形を調べる（`check`）。
- ひな形：`template/docs/design/TEMPLATE.md`（デザインドック）・`template/docs/decisions/TEMPLATE.md`（ADR）。
- CI の部品 `.github/workflows/design-doc.yml`。呼び出し側は `template/docs/design-doc-workflow.yml` を `.github/workflows/design-doc.yml` に写す。
- 調べもの：WebSearch・WebFetch（ほかの AI は自分の検索。[tool-map.md](tool-map.md)）。
- satou さんに選んでもらうこと：カード（ほかの AI・人は Issue のラベル needs-decision。[tool-map.md](tool-map.md)）。
- スキル design-doc（`bootstrap/skills/design-doc/SKILL.md`）がこの手順書を読ませる。

## 手順

`<sw>` は shared-workflows を clone したフォルダ、`<repo>` は作るシステムのリポジトリのフォルダ。

### A. 書くかを決める

1. 下の「迷ったとき」の表で、デザインドック・ADR・どちらも書かない、のどれかを決める。

### B. 調べる（コードを書く前）

2. 需要・競合・法令・値段を調べ、`<repo>/docs/research.md` に出典つきで書く（例：skill-saiyo・zairyu-kigen・teigaku-flow の docs/research.md）。
3. 作り（部品・無料枠・鍵）の公式の説明を読み、要点と URL を控える。

### C. デザインドックを書く

4. `node <sw>/scripts/design-doc.mjs new <repo> <英小文字-ハイフンの名前> "<題>"` を実行する。`docs/design/NNNN-<名前>.md` ができる。
5. この順に埋める：概要 → 目標・目標にしないこと → 使う人と場面 → 検討したほかの案（2つ以上。「作らない」「既製品を使う」も案にする）→ 設計 → 横断の心配ごと → テスト → 公開と戻し方 → 危ないこと → 出典。
6. 当てはまらない節は見出しを残して「なし（理由）」と1行書く。
7. 長さは新しいシステムで3〜10ページ、小さな機能で1〜3ページ。超えたら、小さな問題ごとに別のドックに分ける。
8. 大事な決めごと（DB・ログインの方式・お金の取り方・持たない個人情報など）は ADR にする：`node <sw>/scripts/design-doc.mjs adr <repo> "<題>" <英小文字-ハイフンの名前>`。ドックの「決めたことの記録」にリンクを書く。
9. `node <sw>/scripts/design-doc.mjs check <repo>` を通す。
10. 先頭の `status:` を「レビュー中」にする。「書く:」の注を全部消し、もう一度 check を通す。

### D. 確かめてもらう

11. ドックだけの PR を出す（コードは入れない）。呼び出し `template/docs/design-doc-workflow.yml` を同じ PR で `<repo>/.github/workflows/design-doc.yml` に写す（最初の1回だけ）。
12. CodeRabbit の指摘を読み、直すか、直さない理由を返事に書く（[common.md](common.md)「CodeRabbit のレビュー」）。
13. 下の「迷ったとき」で satou さんに聞くものがあれば、カードで1回だけ聞く。待つあいだは、おすすめの案で先に進めてよい（取り消せないこと・お金・外への送信だけは待つ）。
14. `status:` を「承認」にし、ADR は「採用」にする。CI が緑ならマージする。

### E. 作る

15. `status:` を「実装中」にする。
16. 小さな PR に分けて作る（1つの PR で1つの目標）。不具合の直しには、直す前は落ちるテストを付ける。
17. 作りがドックとちがってきたら、同じ PR でドックを直し、「変更の記録」に1行足す。決めごとを変えるなら、古い ADR は書き換えず、新しい ADR を作って古い方を `status: 置き換え：ADR-NNNN` にする。
18. AGENTS.md に、そのリポジトリの決まり（テストのコマンド・してはいけないこと）を足す。

### F. 出す・見直す

19. 公開したら `status:` を「完了」にし、`review_by:` に1年後の日付を入れる。
20. `review_by` を過ぎると check が知らせる。そのときは、当たったこと・外れたことを「変更の記録」に書き、次の見直す日を入れる。

## 迷ったとき

| もし | すること |
| --- | --- |
| 新しいリポジトリ・新しいシステム（ゲーム以外） | デザインドックを書く（C から） |
| 既にあるシステムに、画面・API・DB の形が2つ以上変わる機能を足す | デザインドックを書く（1〜3ページでよい） |
| 部品・方式を1つ選ぶだけ（DB・ライブラリ・ログインの方式など） | ADR だけ書く（手順 8） |
| 答えが1つしかない直し・言い回し・小さな画面の直し | どちらも書かない（PR の説明で足りる） |
| 試してみないと分からない | 先に小さく試作し、結果を「検討したほかの案」に書いてからドックを進める |
| 目標そのものが変わる・お金がかかる・法令の判断が要る・個人情報を新しく持つ | satou さんにカードで聞く（おすすめと理由を添える） |
| それ以外の設計の選択 | AI がおすすめの案で決め、ADR に残す（聞かない） |
| どれにも当たらない | 止めて、Issue（ラベル needs-decision）に状況を書く |

## 完了条件

- `<repo>/docs/design/` に、状態が「完了」のデザインドックがある（取りやめたなら「取り下げ」）。
- 大事な決めごとが `<repo>/docs/decisions/` に ADR としてあり、ドックからリンクされている。
- `node <sw>/scripts/design-doc.mjs check <repo>` が通り、PR の Design doc が緑。
- ドックと作りが合っている（ちがう所は「変更の記録」に書いてある）。

## やってはいけないこと

- コードを先に書いて、あとからドックを作る（考えをそろえる意味がなくなる）。
- 「検討したほかの案」を1つで済ませる。
- 採用した ADR を書き換える（新しい ADR で置き換える）。
- ドックに鍵・パスワード・個人情報を書く。
- 申請書・届出書の代わりを作る設計にする（行政書士法・社労士法。各リポジトリの AGENTS.md）。
- 有料の部品をドックの中だけで決める（satou さんにカードで金額を聞く）。

## 調べた要点と出典

- デザインドックは「背景と範囲・目標と目標にしないこと・設計・検討したほかの案・横断の心配ごと（セキュリティ・個人情報・監視）」が骨組み。ほかの案が一番大事な節の1つ。答えが1つしかないときは書かない。書く→レビュー→作りながら直す→1〜2年後に見直す、の一生がある。[Malte Ubl「Design Docs at Google」](https://www.industrialempathy.com/posts/design-docs-at-google/)
- 多くの会社のひな形は、上に「危ないこと・未決のこと・テストと公開・監視」と、状態・決める人・見直す日を足している。小さな決めごとは軽い ADR に。[Gergely Orosz「Companies Using RFCs or Design Docs」](https://blog.pragmaticengineer.com/rfcs-and-design-docs/)
- ADR は MADR 4.0（2024-09）の形：背景と問題・決め手・検討した案・決めたこと（結果・確かめ方）。`docs/decisions/NNNN-title.md`、状態は proposed / accepted / rejected / deprecated / superseded。[MADR](https://adr.github.io/madr/)・[adr/madr（GitHub）](https://github.com/adr/madr)
- AI と作るときは、仕様 → 計画 → 作業の順に文書を先に固め、AI がそれを読んで作る（仕様駆動の開発）。[GitHub Blog「Spec-driven development with AI」](https://github.blog/ai-ml/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/)
