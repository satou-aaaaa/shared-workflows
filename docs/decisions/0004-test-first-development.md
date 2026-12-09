---
status: 採用
date: 2026-12-09
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-06-09
enforced_by: scripts/dev-quality.mjs, scripts/design-doc.mjs, .github/workflows/design-doc.yml
supersedes:
superseded_by:
---

# 有料サービスはテストから作り、受け入れ条件・用語・ドメインの層を CI で見る

## 要約

外部の部品を入れない有料サービス（Workers ＋ node:test）で、テストを後回しにしがちなことに対して、デザインドックの受け入れ条件（前提・もし・ならば）と用語表をテストの名前・コードの名前につなぎ、PR ごとに `dev-quality.mjs` で見る案を選び、Cucumber などの BDD の道具を入れる案は選ばなかった。依存を増やさずに、ドック・テスト・コードの食いちがいを機械で見つけられるためで、受け入れ条件を自然文のまま実行はできないことは受け入れる。

## 背景と問題

2026-12-09 satou さん「基本的にテストコードを作るようにしてほしい。テスト駆動開発・振る舞い駆動開発・ドメイン駆動設計のエッセンスも取り入れて」「機械的にできる部分は CI に載せて」。各サービスは「外の部品は入れない（node:test と node:sqlite）」が決まり。sandbox（行政書士ソフト）は Cucumber.js を例外として入れ（同 ADR-0016）、カバレッジの下限（行 99・分岐 95）・ミューテーションテスト（Stryker）・性質のテスト（fast-check）も使っている。有料サービスでは、何をどこまで CI で見るか？

## 決め手

- 依存を増やさない（各サービスの AGENTS.md「外の部品は入れていない」）
- 機械で見られることは人と AI の注意に頼らない（2026-12-09 satou さん）
- いきなり止めない（今のリポジトリが一斉に赤くならない）

## 検討した案

### ドックの AC 番号をテストの名前に入れ、dev-quality.mjs で見る

- よい点：依存なし。node:test のまま。ドックの受け入れ条件・用語表とコードの食いちがいが PR で分かる
- 悪い点：受け入れ条件の文そのものは実行されない（番号でつなぐだけ）。テストの中身が条件どおりかは人と AI が見る

### Cucumber.js で .feature を実行する（sandbox の形）

- よい点：自然文のシナリオがそのまま動く
- 悪い点：依存が増える（各サービスの決まりに反する）。ステップ定義の二重の手間。日本語の鉤括弧に独自の型が要る（sandbox ADR-0016）

### 決まりを手順書に書くだけ（CI で見ない）

- よい点：手間が無い
- 悪い点：忘れても誰も気づかない

## 決めたこと

1つ目の案を選ぶ。デザインドックのひな形を `template: 2` にして「用語」「境界」「受け入れ条件」を足し、`design-doc.mjs` が形（前提・もし・ならば・用語の行）を見る。`dev-quality.mjs` が、コードを変えてテストを変えていない・AC 番号がテストに無い・カバレッジ（行・分岐）が下限より低い・ドメインのファイルが外（fetch・DB・画面・env・localStorage）を使う・ドメインの export が用語表に無い、を見る。共通部品 `design-doc.yml` の `quality_mode` は既定 warn（知らせだけ）で、各リポジトリが `docs/design/quality.json` の `strict` に名前を足して1つずつ止める形にする。ミューテーションテスト・性質のテストは、間違えると実害が大きい計算（料金・期限）に限って、そのリポジトリの ADR で入れてよい。

## 結果

- よい：テストの抜けと、ドック・テスト・コードの言葉のずれが PR で見える。依存は増えない
- 悪い：AC 番号を付ける手間。カバレッジを測る分 CI が数秒〜数十秒のびる。warn のあいだは見逃しうる

## 確かめ方

Lint の `dev-quality.mjs --self-test` と `design-doc.mjs --self-test`。見直す日に、各リポジトリの quality.json の `strict` がどこまで増えたか、warn の知らせが放っておかれていないかを見る。

## 出典

- [Kent Beck「Canon TDD」](https://tidyfirst.substack.com/p/canon-tdd)：テストの一覧 → 1つ → 通す → 整える
- [Dan North「What's in a Story?」](https://dannorth.net/whats-in-a-story/)：受け入れ条件は Given / When / Then
- [Martin Fowler「BoundedContext」](https://martinfowler.com/bliki/BoundedContext.html)：言葉の意味が変わる所で境界を分ける
- [Node.js「Collecting code coverage」](https://nodejs.org/en/learn/test-runner/collecting-code-coverage)：`--test-coverage-lines` などの下限
- satou-aaaaa/sandbox の docs/adr/0011（ミューテーション・性質のテスト）・0016（Cucumber を例外で入れた理由）

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
