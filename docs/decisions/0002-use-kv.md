---
status: 採用
date: 2026-12-25
decider: satou
reversibility: 戻しにくい
confidence: 中
review_by: 2099-01-01
enforced_by: なし（試し）
supersedes: ADR-0001
superseded_by:
---

<!-- ADR（決めたことの記録）のひな形。MADR 4.0 に、Y 文の要約・確信の度合い・取り消しやすさ・守らせる検査を足した形。
     1件1ファイル、docs/decisions/NNNN-<英小文字-ハイフン>.md。作るのは
     node scripts/design-doc.mjs adr <リポジトリ> "<題>" <英小文字-ハイフンの名前>（番号を自動で振り、一覧 README.md も作り直す）。
     状態：提案 → 採用 / 却下。採用・却下したら本文は書き換えない（足すのは「見直しの記録」だけ。CI が見る）。
     決めごとを変えるときは新しい ADR を作り、新しい方の supersedes: に ADR-NNNN、古い方を status: 置き換え・superseded_by: ADR-NNNN にする。
     「書く:」で始まる注は、状態を「提案」から進める前に全部消す。書くかどうか・書き方は shared-workflows の routines/dev-flow.md「ADR」。 -->

# KV にする

## 要約

小さな会社で、保存の置き場に困り、D1 を選び、KV は選ばなかった。無料で SQL が使えるためで、移しにくさは受け入れる。



## 背景と問題



## 関係する法令

| 法令 | 条文・要点 | ぶつかり | 出典 |
| --- | --- | --- | --- |
| 民法 129AC0000000089 | 第166条 | なし | https://laws.e-gov.go.jp/law/129AC0000000089・2026-12-15 |

## 決め手

- 無料枠



## 検討した案



### D1

- よい点：SQL
- 悪い点：移しにくい

### KV

- よい点：速い
- 悪い点：検索できない

## 決めたこと



## 結果



## 確かめ方



## 出典

- https://adr.github.io/madr/



## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
