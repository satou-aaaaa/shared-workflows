---
title: リファクタリング常時化・DDD・TDD/BDD・アジャイル手法
status: 承認
created: 2026-12-15
author: Claude（プロジェクトのスレッド「リファクタリングと DDD・TDD・BDD を常に回す」）
decider: satou
review_by: 2027-06-15
template: 3
---

# リファクタリング常時化・DDD・TDD/BDD・アジャイル手法

## 概要

satou さんの求め（2026-12-15）：①テストカバレッジなどを測りながらリファクタリングを常に回す仕組み ②内部の構造に DDD ③TDD・BDD を広く ④アジャイル周りで採れる手法を採る。
有料6サービス（roumu-gimu-pack・skill-saiyo・teigaku-flow・teigaku-hyoka・yosoku-game・zairyu-kigen）と coedo-kit に、新しい定期実行を増やさず、毎日の改善の回（`routines/service-improve.md`）と手元のスクリプトで効かせる。

## 背景と課題

ADR-0004（TDD/BDD/DDD の道具）・ADR-0005（手法の表）で、AC・用語表・ドメイン層・カバレッジ下限・DORA の指標までは入った。残る穴は4つ：
1. 測るのは「下限を割ったか」だけで、複雑さ・長さ・重なりを見て整える回が無い（Fowler は小さな整えを日常にせよと言う）。
2. DDD は用語表とドメイン層の分離だけで、サービスごとの段階（用語集 → 境界 → ドメイン層 → 置き場所）が決まっていない。
3. 「落ちる試験から」は決まりだけで、直す前に本当に落ちたかを確かめる道具が無い。
4. アジャイルの手法（XP・Scrum・Kanban・CD など）のうち何を AI だけの運用に採るかが未整理。

## 関係する法令

| 法令（名前と法令ID） | 条文・要点 | 決めごととのぶつかり | 出典（URL・確認した日） |
| --- | --- | --- | --- |
| なし（開発の進め方と社内の道具の決めごとで、お客様の個人情報・契約・表示を扱わない） | なし | なし | https://laws.e-gov.go.jp/ ・2026-12-15 |

## 目標

- 各サービスで、複雑さ・長さ・重なり・カバレッジを1コマンドで測り、悪くなったら PR の前に気づける（ラチェット）。
- 毎日の改善の回に「リファクタリング1つ」が入る。試験が緑のまま、ふるまいを変えない。
- DDD の段階（K の手順）を1サービスずつ小さな PR で進め、進み具合が表で見える。
- 直しの PR は、直す前のコードで試験が落ちることを手元で確かめてから出す。
- アジャイルの手法を、採用・見送りの表で決め、採用したものは完了条件・WIP・ふりかえりとして手順書に入る。

## 目標にしないこと

- 新しい定期実行（Routine）を足す（手順書の中の節とスクリプトで済ませる）。
- 依存の追加（ESLint・Stryker・jscpd など）。別 ADR で1つずつ（ADR-0005）。
- 構造の大改造を1つの PR で行う。

## 使う人と場面

- 毎日の改善の回の AI：測る → 一番点数の高い所を1つ整える → 試験緑のまま PR。
- 直しを出す AI：直す前に落ちる試験を足し、`red-first.mjs` で赤を確かめる。
- satou さん：月1のふりかえりの結果だけ読む。

## 用語

| 言葉 | 意味 | コードでの名前 |
| --- | --- | --- |
| 点数 | 整える優先度（高いほど先） | `score` |
| 基準 | 点数の上限を決めるファイル docs/refactor-baseline.json | `regressions` |
| 赤 | 直す前のコードで試験が落ちること | `runAtBase` |
| ふるまい | 外から見える動き（変えない） | — |

## 境界

3つのコンテキストに分ける。①測る（refactor-scan：コードを読むだけ） ②赤を確かめる（red-first：git と試験の実行） ③手順（routines：人と AI が読む）。道具はどちらも標準ライブラリだけで、サービスのコードを書き換えない。

## 受け入れ条件

### AC-REFACTOR-1：悪化したら止まる

- 前提 基準ファイルがあり、あるファイルの複雑さが上がった
- もし `refactor-scan --check` を回す
- ならば そのファイルが「悪くなった」と出て終了コードが1になる

### AC-REDFIRST-1：直しなのに赤を踏んでいない

- 前提 題に「直す」を含む PR で、変えた試験が直す前のコードでも通る
- もし `red-first` を回す
- ならば 問題として知らせ、`--mode fail` では止める（「テスト不要: 理由」で通せる）

## 設計

- `scripts/refactor-scan.mjs`：src/・public/ の JS を、コメント・文字列を除いて読み、関数ごとの複雑さ・長さ・深さ、同じ6行の重なり、lcov のカバレッジから点数を出す。`--check` は `docs/refactor-baseline.json` より悪くなったファイルで止まる（ラチェット。基準は良くなったときだけ書き直す）。
- `scripts/red-first.mjs`：PR で変えた試験を、`--base` のコードの worktree に載せて走らせ、落ちたかを見る。
- DDD の段階（dev-flow.md K）：①用語集（ドックの用語表）②境界（コンテキストの分け）③ドメイン層（外を使わないファイル。dev-quality の domain）④ドメインの置き場所を src/domain/ に揃える⑤値オブジェクトと不変条件を試験で守る。サービスごとの段階は表（K）に1行。
- アジャイル（dev-flow.md L・ADR-0008）：採用＝完了の定義（DoD）・WIP 制限・月1ふりかえり・小さな歩幅の整え／見送り＝スプリント・ポイント見積もり・朝会。

## 検討したほかの案

### 案A：手順書の節とスクリプト（採用）

- よい点：新しい定期実行・依存が要らない。どの AI でも人でも使える。
- 悪い点：測りが近似（構文木を作らない）。

### 案B：ESLint の complexity ルール・jscpd・SonarQube を入れる

- よい点：測りが正確。
- 悪い点：依存・サービスが増える。ADR-0005 の順（④ ESLint）に合わせて別 ADR。近似で足りるかを1か月見て決める。

### 案C：リファクタリング専用の定期実行を足す

- よい点：確実に毎日回る。
- 悪い点：Routine が増え、トークンを使う。毎日の改善の回に入れれば足りる。

## 横断の心配ごと

- セキュリティ・個人情報・お金・鍵：なし（読むのは自分のソースだけ。依存なし・外へ送らない）。
- 監視：refactor-scan・red-first は check.sh の自己テストで壊れたら気づく。

## テストと確かめ方

`node scripts/refactor-scan.mjs --self-test`・`node scripts/red-first.mjs --self-test` を check.sh に入れる（Lint が回す）。実サービスでの試走は shared-workflows 自身（scripts/）に対して行い、点数が出ることを確かめた。

## 公開と戻し方

PR → Lint → main。道具と手順書だけなので、revert で戻る。サービス側の導入は1サービス1PRで、基準ファイルを置くだけ。

## 危ないことと未決のこと

- 近似の測りが誤検知する：目安なので「点数」を並べるだけにして、止めるのはラチェット（悪化）だけにする。
- 同じ repo を並行して触る他のスレッドとぶつかる：サービス側は小さな PR を1サービスずつ。
- 未決：複雑さの目安（10・60行・深さ4）が実情に合うか。1か月見て quality.json で調整。

## 決めたことの記録

- [ADR-0007](../decisions/0007-refactor-loop-red-first.md)：リファクタリングを測って常に回し、赤→緑を確かめる
- [ADR-0008](../decisions/0008-agile-practices-for-ai.md)：アジャイルの手法は AI だけで回すのに効くものを採る

## 出典

- Martin Fowler『Refactoring 第2版』・[Fowler「Opportunistic Refactoring」](https://martinfowler.com/bliki/OpportunisticRefactoring.html)：ふるまいを変えない小さな整えを、機能の作業のついでに常に行う。
- [McCabe「A Complexity Measure」(1976)](https://ieeexplore.ieee.org/document/1702388)：循環的複雑度。
- [Eric Evans『Domain-Driven Design』・Fowler「BoundedContext」](https://martinfowler.com/bliki/BoundedContext.html)：用語と境界。
- [Kent Beck「Canon TDD」](https://tidyfirst.substack.com/p/canon-tdd)・[Cucumber「BDD」](https://cucumber.io/docs/bdd/)：先に落ちる試験・Given/When/Then。
- [Extreme Programming Rules](http://www.extremeprogramming.org/rules.html)・[Scrum Guide 2020](https://scrumguides.org/scrum-guide.html)・[Kanban Guide](https://kanbanguides.org/)・[DORA: Continuous delivery](https://dora.dev/capabilities/continuous-delivery/)：アジャイルの手法。

## 変更の記録

| 日付 | 変えたこと |
| --- | --- |
| 2026-12-15 | 下書き・承認（satou さんの求め。取り消せて無料で方針に合うため AI が決めた） |
