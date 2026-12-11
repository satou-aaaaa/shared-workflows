---
status: 採用
date: 2026-12-11
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-03-11
enforced_by: scripts/dora-keys.mjs, routines/dev-flow.md
supersedes:
superseded_by:
---

# TDD・BDD・DDD のほかの手法は「採用・次に・見送り」の表で決め、入れるのは取り消せて無料のものから

## 要約

TDD・BDD・DDD（ADR-0004）に加えて、ほかのベストプラクティスも基本的に取り入れたいという求めに対し、手法ごとに「今あるか・費用・戻しやすさ」を `routines/dev-flow.md` の I の表で決め、PR から測れる DORA の指標（`scripts/dora-keys.mjs`）を足す案を選び、全部を一度に入れる案は選ばなかった。依存や費用を増やさず、効くものから順に足せるためで、表の「次に」の手法はまだ入っていないことを受け入れる。

## 背景と問題

2026-12-11 satou さん「テスト駆動開発・振る舞い駆動開発・ドメイン駆動設計など、ベストプラクティスと言われているものは基本的に取り入れたい。ほかにも有効な方法がないか調べて」。すでに入っているのは、ADR・デザインドック・TDD/BDD/DDD の道具（ADR-0004）・性質テスト・入力ぶつけ・権限の表・日付・一生の通し・組み合わせ（coedo-kit ADR-0016）・カバレッジ下限・移行検査・トランクベース（小さな PR と自動マージ）。ほかに何を、どの順で入れるか？

## 決め手

- 取り消せて無料（依存・費用を増やさない。2026-10-16 satou さんの決まり）
- すでにある仕組みと重ねない
- 測れるものは測る（DORA は「AI は強い所を強め、弱い所を壊しやすくする」と言う。品質の土台が先）

## 検討した案

### 表で決め、無料で取り消せるものだけ今入れる

- よい点：効く順に足せる。大きな方針の選択（依存・費用が増えるもの）だけ satou さんが決める
- 悪い点：「次に」の手法は、決まるまで入らない

### 全部を一度に入れる

- よい点：抜けが無い
- 悪い点：依存と CI 時間が増える。効果が測れず、どれが効いたか分からない

## 決めたこと

1つ目の案を選ぶ。`routines/dev-flow.md` の I に手法の表を置く。今入れたのは `scripts/dora-keys.mjs`（PR のマージ数・リードタイム・「直し」の割合）。型検査・ミューテーションを料金と期限の計算に広げる・契約テストは、依存や CI 時間が増えるので別の ADR で決める。

## 結果

- よい：どの手法を入れたか・なぜ見送ったかが残る。DORA の数字で、手法を入れた効果を見られる
- 悪い：直しの割合は題の言葉からの目安で、本番に出した時刻・復旧時間は PR から分からない

## 確かめ方

`node scripts/dora-keys.mjs --self-test`（Lint の check.sh）。見直す日に、表の「次に」がどこまで進んだか、リードタイムと直しの割合が手法を入れた前後でどう動いたかを見る。

## 出典

- [DORA「Software delivery performance metrics」](https://dora.dev/guides/dora-metrics-four-keys/)：変更のリードタイム・出す頻度・変更の失敗率・復旧時間。1つのアプリを時間で追う
- [DORA「Trunk-based development」](https://dora.dev/capabilities/trunk-based-development/)：小さな変更を毎日 main へ・テストを通さないと入れない
- [Martin Fowler「ContractTest」](https://martinfowler.com/bliki/ContractTest.html)：外の部品の代役が本物と同じ答えをするかを定期で確かめる
- [Google「State of Mutation Testing at Google」](https://research.google/pubs/state-of-mutation-testing-at-google/)：差分だけにミューテーションをかけると量が減って読める
- [Scrum.org「DORA 2025 summary」](https://www.scrum.org/resources/blog/dora-report-2025-summary-state-ai-assisted-software-development)：AI は強い所も弱い所も大きくする

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
