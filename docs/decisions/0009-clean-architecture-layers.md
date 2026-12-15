---
status: 採用
date: 2026-12-15
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-06-15
enforced_by: scripts/dev-quality.mjs, routines/dev-flow.md
supersedes:
superseded_by:
---

# 各サービスの内部は、DDD に加えてクリーンアーキテクチャの層に分け、依存の向きを検査で止める

## 要約

各サービスの内部構造が「worker.js に何でも書く」形に流れやすいという困りごとに対して、ドメイン駆動設計（DDD）の用語・境界に加え、クリーンアーキテクチャの層（内側から domain・usecase・adapter・framework）に分け、「内側が外側を import しない」を `dev-quality.mjs` の `layers` 検査で止める形を選び、層を決めずに domain だけを見る今の形や、一度に全サービスを組み替える形は選ばなかった。D1・Stripe・メールを外側の adapter に閉じ込めると、料金・期限・権限の決まりを DB 抜きの速い試験（TDD）で守れ、外の道具の差し替えも楽になるためで、層のぶんファイルが増えることは受け入れる。組み替えは1サービス・1段階・1 PR で進める。

## 背景と問題

satou さんから「ドメイン駆動設計とクリーンアーキテクチャの考え方を入れ、テストコード開発（TDD）を基本にしたい」と依頼（2026-12-15）。今あるのは DDD の5段階表（用語集→境界→ドメイン層→置き場所→不変条件）と、domain が fetch・env・DB・画面を使わない検査（`domain`）だけで、ユースケース（申込む・更新する・承認する）と外の道具（D1・Stripe・メール）の分け方は決まっていない。

## 関係する法令

| 法令（名前と法令ID） | 条文・要点 | 決めごととのぶつかり | 出典（URL・確認した日） |
| --- | --- | --- | --- |
| なし（社内の作り方で、お客様のデータ・契約・表示の中身を変えない） | なし | なし。個人情報の保護・削除の約束（ADR-0015 coedo-kit）は adapter の層で守り続ける | https://laws.e-gov.go.jp/ ・2026-12-15 |

## 決め手

- 依存の規則（Dependency Rule）：ソースコードの依存は内側へだけ向く。内側の層は外側の名前を知らない（Robert C. Martin『Clean Architecture』第22章）。
- ドメインモデルは外の道具から切り離して表す（Eric Evans『Domain-Driven Design』・Fowler「BoundedContext」）。
- 速い試験：domain と usecase は DB・通信なしで `node --test` が1秒で回り、落ちる試験から作る（Canon TDD）が続けやすい。
- 検査で止められる：import の向きは静的に分かるので、AI が勝手に崩しても機械が見つける。

## 検討した案

### 4つの層＋依存の向きの検査（選んだ）

- よい点：決まり（domain）・使い道（usecase）・外の道具（adapter）・入口（framework）で責任が分かれ、依存の向きを機械が守る。段階的に入れられる（層を宣言したファイルだけ見る）。
- 悪い点：ファイルが増え、小さなサービスでは過剰に見える。usecase を薄く保たないと形だけになる。

### domain だけ分ける（今の形）

- よい点：何も増えない。
- 悪い点：D1・Stripe・メールの呼び出しが worker.js に混ざり、料金・期限の決まりを使う手順（usecase）が DB なしで試せない。

### 全サービスを一度に組み替える

- よい点：形がすぐ揃う。
- 悪い点：変更が大きく、動いている有料サービスを壊す。refactor-scan のラチェットと合わない（小さな歩幅）。

## 決めたこと

- 層は内側から `domain`（決まり・計算・不変条件）・`usecase`（1つの使い道。外の道具は引数の「口（port）」で受ける）・`adapter`（D1・Stripe・メール・時計の実装）・`framework`（worker.js・画面の .js。入口・つなぎ）。
- `docs/design/quality.json` の `layers` に、内側から外側の順で `{name, paths, pure}` を書く。`pure: true` の層（domain・usecase）は fetch・env.・DB・画面・保存を使わない。
- 内側が外側を import したら `layers` が知らせる。`strict` に `layers` を足すと止まる。層に入れていないファイルは見ない（今の worker.js を壊さず、切り出したものから足していく）。
- 新しい決まり・計算は、まず domain に落ちる試験から書く（red-first）。

## 結果

- よくなること：決まりの試験が速く確か。D1・Stripe を差し替えても決まりは動かない。
- 悪くなること：切り出しの PR がサービスの数だけ要る。形だけの usecase を作らないよう、レビュー（refactor-scan の点数）で見る。

## 確かめ方

- `scripts/dev-quality.mjs --self-test`（Lint が回す）：外側が内側を読むのはよい・内側が外側を読むと止まる・pure の層が fetch を使うと止まる・strict で warn でも止まる。
- 各サービスの `quality.json` に `layers` があり、`dev-quality` が緑。

## 出典

- Robert C. Martin『Clean Architecture』（2017、The Dependency Rule）・ブログ「The Clean Architecture」 https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- Eric Evans『Domain-Driven Design』（2003）・Martin Fowler「BoundedContext」 https://martinfowler.com/bliki/BoundedContext.html
- Alistair Cockburn「Hexagonal architecture（Ports and Adapters）」 https://alistair.cockburn.us/hexagonal-architecture/
- Kent Beck「Canon TDD」 https://tidyfirst.substack.com/p/canon-tdd

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
| 2026-12-15 | 採用。`layers` 検査を足した。各サービスへは1つずつ。 |
