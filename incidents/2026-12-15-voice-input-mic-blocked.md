# 全サービスの「声で入力」が、押しても何も入らず何も言われなかった（ヘッダーがマイクを止めていた）

- 種類: 操作の反応
- 場所: 共通部品 coedo-kit（kit/util.js・ui/a11y.js）と、全サービスの public/_headers（スキル採用の応募画面で気づいた）
- 気づいた人: satou さん（スキル採用の応募画面）
- 影響: 有料サービス・会社HPの全ページで、音声入力が一度も使えなかった。押すとボタンの表示は変わるが字は入らず、理由も出なかった。受付は閉じているので、お客様への影響は無い。

## 起きたこと
- 12/9 に音声入力（ui/a11y.js）を全サービスへ入れた。そのころから全サービスのヘッダーは `Permissions-Policy: camera=(), microphone=(), geolocation=()` で、マイクを使えない設定のままだった。
- 12/15 に satou さんが応募画面で「声で入力」を押して、字が入らないことに気づいた。

## 原因
- ブラウザは `microphone=()` のページでは、そのページ自身にもマイクを渡さない（実 Chromium で `document.featurePolicy.allowsFeature("microphone")` が false になることを確認）。音声入力の部品と、全サービスの守りのヘッダーが、別々の場所で決められ、お互いを知らなかった。
- 失敗の文（マイクが使えません等）は、読み上げ専用の隠れた欄（`.a11y-live`）にしか出さず、目で見る人には「何も起きない」ように見えた。

## なぜ見つからなかったか
- ヘッダーの検査（testing/security.mjs）は「Permissions-Policy が付いているか」しか見ず、中身がマイクを止めていても通した。音声入力のテストは文字列の有無を見るだけで、ヘッダーと合わせて動くかを見る所が無かった。
- ボタンを押したときのエラーが見える所に出るか、を確かめる試験が無かった。

## 対策
- [x] 直す: `microphone=(self)` に変え、エラー・状態を見える欄（`.a11y-voice-msg`）に出すようにした（coedo-kit #67、各サービスの配布 PR）。
- [x] 防ぐ: `testing/security.mjs` が `microphone=()` を問題にし、`test/voice.test.js` がエラーごとに見える欄へ出ることを、`testing/shared/ui-parts.test.js` が各サービスの `public/_headers` を見張る（coedo-kit #67）。
- [x] 防ぐ: サイトの設定がマイクを止めているときは、押した人に見える形で知らせる（`ui/a11y.js` の `micBlocked`、coedo-kit #67）。

## 再発防止の確かめ方
- coedo-kit で `npm test`（`test/voice.test.js`）。各サービスで `npm test`（`test/ui-parts.test.js`）。
