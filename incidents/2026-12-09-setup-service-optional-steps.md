# Setup service が、指定の無い Stripe で止まり、D1 の無い Worker に D1 を作りかけた

- 種類: 動作
- 場所: scripts/setup-service.mjs（coedo-kit の Actions「Setup service」）
- 気づいた人: Claude（6サービスに独自ドメインの権限を足すために回したとき）
- 影響: 5つの回が Stripe の段で止まり、独自ドメインの権限が足されなかった（済んだ段はそのまま。もう一度回せば続きから）。zairyu-kigen の回は D1 を作る前に取り消した。satou さんの作業は増えていない。

## 起きたこと
- 12/9 15:10 JST、独自ドメインだけを足すつもりで、stripe_account を付けずに6つ回した。組織の鍵（sk_org_）が入っていたので Stripe の段に入り、`Stripe-Context` が無いと断られて止まった。
- zairyu-kigen（静的ページだけ・d1_databases なし）でも、名前から D1 を作る作りだった。

## 原因
- 「鍵があれば Stripe をする」「名前から D1 を作る」と、ほかの指定や wrangler.jsonc の中身を見ずに決めていた。

## なぜ見つからなかったか
- 偽の Stripe はふつうの鍵だけ、偽の wrangler.jsonc は D1 ありの1つだけで試していた。

## 対策
- [x] 直す: `scripts/setup-service.mjs` は組織の鍵で相手のアカウントが無ければ Stripe を「↷」で飛ばし、wrangler.jsonc に d1_databases が無ければ D1 を作らない。
- [x] 防ぐ: `scripts/check-setup-service.mjs` に、組織の鍵で相手が無い回と、d1_databases の無い回を足した。直しを外すと落ちる（確かめた）。
- [x] 見つける: `scripts/setup-service.mjs` は止まったときに「ここまでに済んだもの」を出す（前の対策のまま）。
