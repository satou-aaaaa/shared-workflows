# Setup service が、作ったばかりの一時トークンで D1 を読めず止まった

- 種類: 動作
- 場所: scripts/setup-service.mjs（coedo-kit の Actions「Setup service」）
- 気づいた人: Claude（定額評価で初めて本番の Cloudflare に向けて回したとき）
- 影響: 定額評価の準備が途中で止まった（Deploy 用トークンと ACCOUNT_ID は GitHub に入った。D1・Resend は未）。satou さんの作業は増えていない。

## 起きたこと
- 12/9 14:14 JST、Setup service を teigaku-hyoka で回した。一時トークンを作った3秒後の D1 の一覧が `10000 Authentication error` で失敗した。

## 原因
- Cloudflare の API トークンは、作った直後はすぐには通らないことがある。作ってすぐ使う前提で書いていた。

## なぜ見つからなかったか
- 偽の Cloudflare（check-setup-service.mjs）は、作ったトークンをすぐ通していた。本物の反映待ちをまねていなかった。

## 対策
- [x] 直す: `scripts/setup-service.mjs` は一時トークンを作ったら、`/tokens/verify` と D1 の一覧が通るまで3秒ごとに最大60秒待つ。
- [x] 防ぐ: `scripts/check-setup-service.mjs` の偽の Cloudflare が、作ったばかりの一時トークンを2回まで断るようにした。待たない書き方に戻すと check-setup-service.mjs が落ちる（確かめた）。
- [x] 見つける: `scripts/setup-service.mjs` は途中で止まったときに「ここまでに済んだもの」を出し、もう一度回せば続きから進む（済んだものは飛ばす）。
