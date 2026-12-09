# 帳簿のログインのリンクが Chrome で「危険なサイト」になり、パスキーを登録できなかった

- 種類: 動作
- 場所: satou-aaaaa/coedo-kit の services/books（帳簿の画面 books.coedoworks.com）・kit/auth.js
- 気づいた人: satou さん
- 影響: 帳簿の最初のログインとパスキー登録が約30分止まった。ほかのサービスでは出ていない（12/9 23:50 に本番8か所・検証5か所を Chrome で確かめた）。帳簿の中身は見られていない（警告で止まり、リクエストは届いていない）。

## 起きたこと
- 12/9 23:20 JST、メールのログインのリンク `https://books.coedoworks.com/api/auth/callback?token=…` を開くと、Chrome が「危険なサイト」（タブの題「セキュリティ エラー」）を出した。
- 警告を通って入ると、その画面は証明書エラー扱いになり、パスキーの登録が「WebAuthn is not supported on sites with TLS certificate errors.」で止まった。
- 同じ Chrome で `/` と `/api/me` は開け、トークンの無い `/api/auth/callback` も止まった。Chrome のネットワークの記録は空（送る前に止めていた）。同じ形の労務の義務パック（roumu.coedoworks.com）のリンクは止まらなかった。
- Google の透明性レポートは「データなし」、Search Console のセキュリティの問題は「検出されませんでした」。

## 原因
- 止めたのはサーバーより前（Chrome の安全確認か、パソコンのセキュリティソフトの URL 検査）。でき立てのサブドメインの `/api/auth/callback?token=` という、なりすましのログインに似た形の URL が当たったと見ている（どちらが止めたかは確かめられていない）。
- 警告を通ったときの証明書エラーの扱いが残り、WebAuthn がそのページで使えなくなった。

## なぜ見つからなかったか
- 本番に出した直後の確かめは、クラウドのブラウザで `/` が開くことまでで、メールのリンクを実際の Chrome で開く通しはしていなかった。テストはサーバーの答えしか見ていなかった。

## 対策
- [x] 直す: coedo-kit #36 でリンクを `/#login=<トークン>` にし、画面の JS が POST /api/auth/link で1回だけ使う形にした（# の後ろはサーバー・メールのリンク検査・ブラウザの安全確認に URL として渡らない）。12/9 23:50 satou さんがパスキーを登録できた。その時点で前の住所も警告なしで開くようになっていた（一時的な判定だった）。
- [x] 防ぐ: `services/books/test/books-ui.test.js` が、メールのリンクの形が `/#login=` で `/api/auth/callback`・`?token=` を含まないこと、GET の入口が無いことを見る。`kit/auth.js` の requestLogin に linkPath を足した（ほかのサービスも同じ形に移せる）。
- [x] 防ぐ: 同じ形が写っていた6サービスも `#login=` へ移した（roumu-gimu-pack #42・skill-saiyo #37・teigaku-flow #32・teigaku-hyoka #28・yosoku-game #22・ai-manga-shi #24。画面の部品は coedo-kit #38 の `ui/login-link.js`）。
- [x] 防ぐ: coedo-kit #40 で外からの検査（`testing/security.mjs`）が、ログインのリンクが `#login=` の形でなければ問題にする。各サービスの npm test（CI）と週1の検証サイトの検査で古い形に戻ると落ちる。
- [x] 防ぐ: 会社のドメインの守りを強めた（Cloudflare で http を https へ寄せる・TLS 1.2 以上・HSTS 6か月。12/9 satou さんがカードで許可。Cloudflare の API `zones/<id>/settings` で always_use_https=on・min_tls_version=1.2・security_header の HSTS を確かめた）。
- [x] 見つける: ログインのある画面を本番に出したら、satou さんの Chrome でメールのリンクを開き、パスキー登録まで通す（coedo-kit の `docs/design/0003-accounting.md` 公開と戻し方）。
