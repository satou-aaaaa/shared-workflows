---
name: "design-doc"
description: "新しいシステム・大きな機能を作るとき、コードより先にデザインドックと ADR を書く手順。satou-aaaaa の商用サービス・道具に使う（ゲームの新作は game-dev）。"
---

# デザインドックから始める開発（全リポジトリ共通）

手順の本文は satou-aaaaa/shared-workflows の `routines/dev-flow.md`。
`git clone --depth 1 https://github.com/satou-aaaaa/shared-workflows`（あれば pull）して読み、その手順どおりに進める。

- 作る：`node <shared-workflows>/scripts/design-doc.mjs new <repo> <英小文字-ハイフンの名前> "<題>"`（ADR は `adr <repo> "<題>" <名前>`）。
- 調べる：`node <shared-workflows>/scripts/design-doc.mjs check <repo>`。PR では共通部品 Design doc が同じことを見る。
- ドックだけの PR を先に出し、マージしてからコードを書く。作りが変わったら同じ PR でドックも直す。
- 目標が変わる・お金・法令・新しく個人情報を持つ選択だけ satou さんにカードで聞く。ほかはおすすめで決めて ADR に残す。
- PR の Design doc が「ADR が要る変更」で止めたら、ADR を足すか、決めごとでなければ PR の本文に「ADR不要: <理由>」。採用した ADR は書き換えず、新しい ADR で置き換える。
- 読めないときは、目標・目標にしないこと・設計・検討したほかの案（2つ以上）・横断の心配ごと・テスト・公開と戻し方・出典 を `docs/design/` に書いてから作る。
