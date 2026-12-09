---
status: 採用
date: 2026-12-09
decider: satou
reversibility: 戻しやすい
confidence: 高
review_by: 2027-06-09
enforced_by: scripts/setup-service.mjs, scripts/check-setup-service.mjs
supersedes:
superseded_by:
---

# お金をとるサービスは coedoworks.com のサブドメインで出し、無料ゲームは GitHub Pages のままにする

## 要約

コエドワークスの有料サービスが `*.workers.dev` のアドレスで出ていることに対して、`<名前>.coedoworks.com` の独自ドメイン（Workers の Custom Domains）で出す案を選び、workers.dev のままにする案は選ばなかった。会社のサービスだと分かり、Stripe・Google ログインの宛先が会社のドメインにそろうためで、サービスを足すたびのゾーン権限とアドレスの付け替えの手間は受け入れる。無料ゲームは GitHub Pages のままにする。

## 背景と問題

2026-12-09 satou さん「基本的にはこの会社の coedoworks のドメインで作るようにしたい」「ルールにした方がいい」「無料ゲームは GitHub Pages のままでよくって、有料のものは coedoworks のドメインがいい」。労務の義務パック・スキル採用・定額ワークフロー・定額評価・コエド漫画・外国人雇用の期限番は `<名前>.sato1212aaaaa.workers.dev` で出ており、アドレスに個人のアカウント名が出る。会社のサイト coedoworks.com は 2026-12-09 に Cloudflare のゾーンが Active になった。

## 決め手

- 利用者から会社のサービスだと分かる（特商法の表記・問い合わせ先と同じドメイン）
- お金はかけない（Custom Domains は Workers 無料プランで使える）
- 手作業で止めない（Setup service が Deploy 用トークンにゾーンの権限を足す）

## 検討した案

### `<名前>.coedoworks.com`（Workers の Custom Domains）

- よい点：DNS と証明書を Cloudflare が作る。0円。会社のドメインにそろう
- 悪い点：Deploy 用トークンにゾーンの権限（Workers Routes Write）が要る。付け替えのとき Stripe の Webhook と Google のリダイレクト URI も移す

### workers.dev のまま

- よい点：手間が無い
- 悪い点：個人のアカウント名が出る。会社のサービスに見えない。workers.dev を切り替えるとアドレスが全部変わる

### サービスごとに別のドメインを買う

- よい点：サービスごとに名前を覚えてもらいやすい
- 悪い点：お金がかかる（お金はこれ以上かけない）

## 決めたこと

お金をとるサービス（Cloudflare Workers で出す非公開の商用サービス）は `<名前>.coedoworks.com` で出す。wrangler.jsonc に `"routes": [{ "pattern": "<名前>.coedoworks.com", "custom_domain": true }]` と `APP_URL` を入れ、Setup service（scripts/setup-service.mjs）が Deploy 用トークンにそのゾーンだけの Zone Read・Workers Routes Write を足し、Stripe の Webhook を新しい宛先へ移して前の宛先を止める。Webhook が移ったら `workers_dev: false` にする。

無料ゲーム（GitHub Pages の公開リポジトリ）は対象外で、`satou-aaaaa.github.io` のままにする。

## 結果

- よくなること：アドレスが会社のものにそろう。新しいサービスは Setup service だけで独自ドメインまで付く
- 悪くなること：付け替えの PR と Setup service の再実行が要る。Google ログインのリダイレクト URI は画面で足す（API が無い）

## 確かめ方

- setup-service は APP_URL が workers.dev の有料サービスに「✋ workers.dev のまま」を出す（scripts/check-setup-service.mjs が見る）
- 各サービスの `test/domain.test.js` が、APP_URL が coedoworks.com のサブドメインで、routes に同じ名前の custom_domain があることを見る

## 出典

- Cloudflare「Custom Domains」：ゾーンが Cloudflare にあれば、Worker にサブドメインを付けると DNS と証明書を作る。https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- Cloudflare「Workers authorization」：Routes・Custom Domains を足す Deploy には「Zone > Workers Routes > Write, scoped to each affected zone」。https://developers.cloudflare.com/workers/authorization/workers/
- Cloudflare「Create tokens via API」：ゾーン1つだけ・アカウントの全ゾーンの resources の書き方。https://developers.cloudflare.com/fundamentals/api/how-to/create-via-api/

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
