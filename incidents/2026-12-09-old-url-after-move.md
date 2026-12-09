# サブドメインへ移したあとも、古い workers.dev のアドレスを Google OAuth に入れかけた

- 種類: 手順の抜け
- 場所: routines/onboarding.md 手順6-4・scripts/setup-service.mjs（coedo-kit の Actions「Setup service」）
- 気づいた人: Claude（定額評価の会員登録を進めていたスレッド）
- 影響: 定額評価を hyoka.coedoworks.com に移したあと、Google OAuth のリダイレクト URI に古い workers.dev のアドレスを入れかけた。入れる前に気づいたので、ログインは壊れていない。

## 起きたこと
- 12/9、6つの有料サービスを `<名前>.coedoworks.com` へ付け替えた（ADR-0003）。wrangler.jsonc・Stripe の Webhook・会社のサイトのリンクは直した。
- 会員登録を進めていた別のスレッドは、プロジェクトのメモリと docs に残っていた古いアドレスを読み、Google のクライアントにそのまま入れかけた。

## 原因
- 付け替えの手順が「コードと Webhook」だけで、外のサービスに登録したアドレス（Google OAuth・パスキー・監視など）と、メモリ・docs に残る古いアドレスを探して直す段が無かった。

## なぜ見つからなかったか
- test/domain.test.js は wrangler.jsonc と public/ だけを見る。外のサービスの登録とメモリは検査で見られない。

## 対策
- [x] 直す: 残っていた古いアドレス（プロジェクトのメモリの労務・スキル採用の本番 URL）を新しいアドレスに直した。
- [x] 防ぐ: `scripts/setup-service.mjs` は独自ドメインのある回に「付け替えの確かめ」を出す（Google の新しい URI を足し古い URI を消す・パスキー・監視・MCP・会社のサイト、と `git grep` とメモリでの古いアドレス探し）。古いアドレスは Cloudflare のアカウントの workers.dev から組み立てる。`routines/onboarding.md` 手順6-4 に同じ2つの段を足した。
- [x] 見つける: `scripts/check-setup-service.mjs` が、独自ドメインの回にこの確かめ（古い Google の URI・git grep・メモリ・パスキー）を出すことを見る。外すと落ちる（確かめた）。
