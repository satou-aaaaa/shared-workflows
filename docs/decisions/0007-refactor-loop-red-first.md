---
status: 採用
date: 2026-12-15
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-03-15
enforced_by: scripts/refactor-scan.mjs, scripts/red-first.mjs
supersedes:
superseded_by:
---

# リファクタリングを測って常に回し、赤→緑を確かめる

## 要約

有料サービス群で、カバレッジの下限しか測っておらず、直しの試験が本当に直す前に落ちたかも確かめていないという困りごとに対して、依存なしの測りスクリプト（refactor-scan：複雑さ・長さ・重なり・カバレッジの点数とラチェット）と赤の確認（red-first）を作り、毎日の改善の回に「リファクタリング1つ」として組み込むことを選び、専用の定期実行を足す案と外部の解析サービスを入れる案は選ばなかった。新しい定期実行・依存・費用が要らないためで、測りが近似であることは受け入れる。

## 背景と問題

2026-12-15 satou さん「テストカバレッジとかも計測しながら、リファクタリングを常に行う仕組みを入れたい」「テスト駆動開発や振る舞い駆動開発は幅広く導入した方がいい」。カバレッジ下限（行90・分岐80・関数85）と AC・用語表・ドメイン層の検査（ADR-0004）はあるが、整える回と、赤を踏んだ証拠が無い。どう「常に」回すか？

## 関係する法令

| 法令（名前と法令ID） | 条文・要点 | 決めごととのぶつかり | 出典（URL・確認した日） |
| --- | --- | --- | --- |
| なし（社内の開発の進め方で、お客様のデータ・契約・表示を扱わない） | なし | なし | https://laws.e-gov.go.jp/ ・2026-12-15 |

## 決め手

- 取り消せて無料（依存・費用を増やさない。2026-10-16 の決まり）
- 新しい定期実行を増やさない（定型作業は原則スクリプト・2026-12-07）
- Actions が止まっていても手元で回る
- テストを弱めない（ふるまいを変えない整えだけ。試験が緑のまま）

## 検討した案

### 案A：依存なしのスクリプト＋毎日の改善の回に組み込む

- よい点：費用なし・依存なし。ラチェットで「悪化だけ止める」ので既存の負債で止まらない。どの AI でも人でも使える。
- 悪い点：構文木を作らない近似で、誤差がある。

### 案B：ESLint complexity・jscpd・SonarQube などを入れる

- よい点：測りが正確で、画面もある。
- 悪い点：依存・サービスが増える。ADR-0005 の順では ESLint は ④ で別に入れる。

### 案C：リファクタリング専用の定期実行を足す

- よい点：毎日確実に回る。
- 悪い点：Routine とトークンが増える。

## 決めたこと

案Aを選ぶ。
1. `scripts/refactor-scan.mjs` で測る。点数＝複雑さ・長さ・深さの目安超え＋重なり＋カバレッジ不足。`docs/refactor-baseline.json` を基準にし、`--check` は悪化だけ止める（ラチェット）。
2. `scripts/red-first.mjs` で、変えた試験を直す前のコードで走らせ、落ちるかを見る。直しの PR で通ってしまうなら問題。
3. `routines/service-improve.md` の毎回の手順に「リファクタリング1つ」を足す（dev-flow.md K・L）。ふるまいを変えない・試験は緑のまま・1 PR 1 つの整え。
4. 目安（複雑さ10・関数60行・深さ4）は quality.json の `refactor` で各サービスが変えてよい。
試走：shared-workflows の scripts/ 76 ファイルを測り、点数が複雑さ100超の関数を正しく先頭に出した。

## 結果

- よくなること：整える所が数字で並び、悪化は止まり、直しの試験の質が確かめられる。
- 悪くなること：測りの誤差・基準ファイルの置き場所が各サービスに1つ増える。

## 確かめ方

`scripts/refactor-scan.mjs --self-test`・`scripts/red-first.mjs --self-test`（check.sh と Lint）。見直す日（2027-03-15）に、点数の合計が下がっているか・誤検知の数を見て、ESLint 等へ移すかを決める。

## 出典

- [Fowler「Opportunistic Refactoring」](https://martinfowler.com/bliki/OpportunisticRefactoring.html)：機能の作業のついでに小さく整える。
- [McCabe「A Complexity Measure」](https://ieeexplore.ieee.org/document/1702388)：循環的複雑度。
- [Kent Beck「Canon TDD」](https://tidyfirst.substack.com/p/canon-tdd)：先に落ちるのを見る。
- [DORA「Code maintainability」](https://dora.dev/capabilities/code-maintainability/)：保守しやすさを測って改善する。

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
