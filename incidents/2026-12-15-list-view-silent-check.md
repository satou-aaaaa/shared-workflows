# 共通の一覧部品 list-view.js を写すと、サービスの「黙った書き換え」検査が落ちた

- 種類: 検査の見逃し
- 場所: 共通部品 coedo-kit（ui/list-view.js）と、public/ の .js を silent 検査で見るサービス（外国人雇用の期限番）
- 気づいた人: Claude（期限番へ一覧部品を写して npm test を回したとき）
- 影響: 配る前に落ちたので、お客様への影響は無い。

## 起きたこと
- 一覧の共通部品（ListView）を期限番へ写すと、`test/silent.test.js`（`assertNoSilentRewrites`）が `list-view.js` の「範囲外のページを端に寄せる行」を「範囲外の値を丸めている」と判定して落ちた。

## 原因
- 共通部品を作ったとき（coedo-kit #68）、写したあとに各サービスの silent 検査が public/ の .js を読むことを確かめなかった。寄せた事実は `clamped` と画面の「N / M ページ」で見せていたが、検査が求める理由の1行（`silent-ok`）が部品に無かった。
- 先に写したサービス（スキル採用・定額ワークフロー・定額評価・労務）は silent 検査を持たないので、落ちるのが期限番まで見つからなかった。

## なぜ見つからなかったか
- 共通部品側のテストに「写した先の検査を通るか」を見る所が無かった。

## 対策
- [x] 直す: 寄せる行に `// silent-ok: 理由` を書いた（coedo-kit #73）。検査を外す・弱める形（skip に足す）は取らなかった。
- [x] 防ぐ: coedo-kit の `test/list-view.test.js` が、list-view.js を silent 検査にそのまま通す（#73）。共通の部品を足すときは、写した先の検査（silent・security・ui-parts）を通る試験を部品側に置く。

## 再発防止の確かめ方
- coedo-kit で `npm test`。サービスへ写したあと `npm test`（`test/silent.test.js`）。
