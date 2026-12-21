# PC ランナーで design-doc の検査が「切れたリンク」で落ち、採用の PR が止まった

- 種類: 公開・CI
- 場所: shared-workflows `scripts/refactor-scan.mjs`（walk）・`dev-quality.mjs`、各リポジトリの design-doc（check / design-doc）
- 気づいた人: AI（採用 #104 の check / design-doc が赤）
- 影響: 本番には出ていない。ランナーの作業フォルダの状態によって、どのリポジトリの PR も止まりうる。

## 起きたこと
- 検査が `.shared-workflows/node_modules` を読もうとして ENOENT で落ち、PR の本文や中身と関係なく赤になった。

## 原因
- refactor-scan が歩くとき、フォルダを除外する判定の前に `statSync` をしていた。検査部品の置き場所 `.shared-workflows/` の中に切れたシンボリックリンクがあると、その stat が例外で止まった。`.shared-workflows/` 自体も除外に入っていなかった。

## なぜ見つからなかったか
- 自己テストが、きれいな一時フォルダだけで回っていた。切れたリンクや検査部品の置き場所を含む形を試していなかった。

## 対策
- [x] 直す: 除外の判定を stat の前に移し、`.shared-workflows` を除外へ足し、stat の失敗は飛ばして続けるようにした（scripts/refactor-scan.mjs）。
- [x] 防ぐ: 自己テストに、切れたシンボリックリンクと `.shared-workflows/` を置いた形を足した（check.sh が回す）。
- [x] 見つける: 同じ自己テストを `scripts/check.sh` と Lint が毎回回すので、同じ形の退行は PR の時点で落ちる。
