---
status: 採用
date: 2026-12-09
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-06-09
enforced_by: scripts/design-doc.mjs, .github/workflows/design-doc.yml
supersedes:
superseded_by:
---

# 新しいシステムはデザインドックから始め、大事な決めごとは ADR に残す

## 要約

AI が多くのリポジトリで開発する状況で、なぜそう作ったかが残らず、同じ議論や逆の変更が起きることに対して、デザインドックと ADR を書き CI で守る案を選び、PR の説明だけに残す案は選ばなかった。事前に考えをそろえ、決めごとに反する変更を止めるためで、書く手間は受け入れる。

## 背景と問題

商用のサービス（労務の義務パック・スキル採用・定額ワークフロー・外国人雇用の期限番）は research.md・infra.md はあったが、ほかの案と選んだ理由がまとまっていなかった。satou さん（2026-12-08・09）「新しくシステムを作るときは、とりあえずデザインドック」「ADR は事前のチェックの仕組みとしてかなりいい。作り込んでほしい」。設計と決めごとをどう残し、どう守るか？

## 決め手

- 書くだけでなく、CI が守る（書き換え・抜けを機械で止める）
- どの AI でも人でも同じ形で書ける（ひな形・道具・手順書）
- 書く手間は、答えが1つしかない作業では要らない形にする

## 検討した案

### デザインドック＋ADR を書き、CI（Design doc）で守る

- よい点：コードより先に考えがそろう。採用した決めごとの書き換えと、ADR が要る変更の抜けを PR で止められる
- 悪い点：書く手間と、検査の見分けの誤り（要らない所で止まる）がある

### PR の説明と AGENTS.md だけに残す

- よい点：手間が無い
- 悪い点：ほかの案と理由が散らばり、あとで探せない。決めごとに反する変更を止められない

### Wiki・Claude Doc に残す

- よい点：書きやすく、見やすい
- 悪い点：コードと離れ、CI で守れない。Claude が使えないときに読めない

## 決めたこと

デザインドックと ADR を書き、共通部品 Design doc で守る。手順は routines/dev-flow.md。ADR は MADR 4.0 に Y 文の要約・確信の度合い・取り消しやすさ・守らせる検査（enforced_by）・見直す日を足した形。

## 結果

- よくなること：なぜそう作ったかが残り、決めごとに反する変更が PR で止まる
- 悪くなること：書く手間。「ADR が要る変更」の見分けが外れると、PR の本文に「ADR不要: 理由」を書く手間が増える

## 確かめ方

- `scripts/design-doc.mjs --self-test`（Lint）が見分け方を試す。`.github/workflows/design-doc.yml` が各リポジトリの PR で守る
- 見直す日に、「ADR不要」と書いた PR と ADR を足した PR の数をくらべ、見分けの外れが多ければ TRIGGERS を直す

## 出典

- Microsoft「Architecture decision record」：足すだけの記録・確信の度合い。https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record
- AWS「ADR process」：採用後は書き換えず置き換える・コードのレビューで ADR に反する変更を止める。https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html
- MADR 4.0：https://adr.github.io/madr/

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
