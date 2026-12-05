# 毎日の Common check が、出さない行のために GitHub API の予算の94%を使っていた

- 種類: 公開・CI
- 場所: shared-workflows の Common check（`.github/workflows/common-check.yml` が呼ぶ `scripts/drift-check.mjs`）
- 気づいた人: 巡回（共通部品の抜けの Issue #738 の「API 754回（予算 800回）・予算の 94%」）
- 影響: まだ止まってはいない。リポジトリが約270本を超えると予算で打ち切られ、後ろのリポジトリの抜けが「確かめられなかった」になる。同じ1時間に動くほかの見回りの API（GITHUB_TOKEN は1時間1,000回）も減らしていた。あわせて、12/1 に作った共通部品の置き場 game-core が「setup.sh が無い」など6行で出ていた。

## 起きたこと
- Common check は drift-check.mjs を DRIFT_ONLY で「共通部品の抜け」だけにしぼって出す。
- しぼるのは出す直前で、その前にリポジトリごとにルールセット・Pages・感想フォームのラベルを API で読んでいた（1本3回ほど×258本＝754回）。これらの行は DRIFT_ONLY に当たらないので、読んでも出していなかった。

## 原因
- DRIFT_ONLY を足したとき（毎日の点検を週次まとめから分けたとき）、しぼるのを「出す行」だけにして、「読むもの」をしぼらなかった。
- game-core はゲームではないのに、ずれの許し（drift-allow.json）を入れていなかった。

## なぜ見つからなかったか
- 予算の残りは Issue の末尾に出るが、94% になるまで目立たなかった。Lint は「予算で止まる形か」は見ていたが、「しぼって出さない行のために API を読んでいないか」は見ていなかった。

## 対策
- [x] 直す: drift-check.mjs が、DRIFT_ONLY で出さない行の見回り（ルールセット・Pages・ラベル）の API を読まない（`wants`・`API_LINES`）
- [x] 直す: game-core の6行を drift-allow.json に理由つきで足した
- [x] 防ぐ: `scripts/check-budgets.mjs` が Lint で、DRIFT_ONLY が API で読む見回りの行に当たらないこと・API_LINES の言い方が flag の文と合っていることを見る
- [x] 見つける: 次の Common check の API 回数が数回に下がったかを見る → 2026-12-05 確かめた。12/2・12/4 の Common check の実行（[run 46934891097](https://github.com/satou-aaaaa/shared-workflows/actions/runs/46934891097)・[run 47323892103](https://github.com/satou-aaaaa/shared-workflows/actions/runs/47323892103) のログの「API 4回」）で、754回から4回に下がった。抜けが無く Issue は立っていない
