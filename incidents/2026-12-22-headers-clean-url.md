# 労務のお問い合わせ：Turnstile を許す CSP が、本番の /contact で効かなかった

- 種類: 検査の見逃し
- 場所: `roumu-gimu-pack` の `public/_headers`（Cloudflare Workers の静的ファイル）
- 気づいた人: 本番を実ブラウザで開いた AI（マージの後）
- 影響: 本番のお問い合わせページで、いたずら除け（Turnstile）の枠が出ず、フォームが送れない状態だった（マージから確認まで約2時間）。

## 起きたこと
- お問い合わせページ（`/contact.html`）にだけ Turnstile の読み込みを許す CSP を `_headers` に書いて、PR を出した。手元の試験は全部緑で、マージして本番へ出た。
- 本番を開くと、アドレスが `/contact` になっていて、枠が出なかった。応答ヘッダーの CSP は全ページ共通の `script-src 'self'` のままだった。

## 原因
- Workers の静的ファイルは `/contact.html` を `/contact` に寄せる。`_headers` の規則は、開かれたアドレスに合わせて当てるので、`/contact.html` だけに書いた規則は `/contact` に当たらなかった。

## なぜ見つからなかったか
- 試験は `_headers` の文字だけを読み、本番が返すアドレスの形を考えていなかった。
- 手元の ui-check は `_headers` を付けずにファイルを開くので、CSP の効き方は見ていなかった。
- マージ後に本番のヘッダーを見る確認が手順に無かった。

## 対策
- [x] 直す: `/contact` と `/contact.html` の両方に同じ規則を置いた（roumu-gimu-pack #115）
- [x] 防ぐ: 個別の `.html` の規則には、`.html` を外した書き方の規則が同じ中身で要る、という試験を足した（`test/contact.test.js`）
- [x] 防ぐ: 同じ試験を全サービス共通のテストにした（coedo-kit #116 の `testing/shared/headers-clean-url.test.js`。`_headers` に個別の `.html` 規則があるサービスだけ見る。労務・スキル採用の本物の `_headers` で通ることも確かめた。新しいサービスは `--new` で入る）
