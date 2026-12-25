# 全リポジトリの新しい PR の Design doc が「Cannot find module scripts/lib/git-env.mjs」で赤になった

- 種類: 公開・CI
- 場所: `.github/workflows/design-doc.yml` の sparse-checkout・`scripts/design-doc.mjs`
- 気づいた人: roumu-gimu-pack の PR #132 を出した作業（check / design-doc だけが赤。コードの失敗ではなかった）
- 影響: #1006 のあとに開かれた PR の `check / design-doc` が全リポジトリで赤になりうる。サービスの本番・遊ぶ人への影響なし。

## 起きたこと
- 2026-12-25 #1006 で `design-doc.mjs`・`dev-quality.mjs` が `scripts/lib/git-env.mjs` を import するようになった。
- design-doc.yml は共通部品の一部だけを sparse-checkout で取っており、`scripts/lib` が入っていなかった。取った先で `Cannot find module .shared-workflows/scripts/lib/git-env.mjs` と止まった。

## 原因
- sparse-checkout の一覧が、取るファイルの import 先と別に手で書かれていて、import を足したときに一覧へ足す決まりも検査も無かった。Selftest・Lint は共通部品のリポジトリ全体を取るので、この欠けは見えなかった。

## なぜ見つからなかったか
- 共通部品のリポジトリの中では全ファイルがあるので、取る側（呼ぶ側のリポジトリ）の一部だけの取り出しでは足りないことを、どの検査も見ていなかった。

## 対策
- [x] 直す: design-doc.yml の sparse-checkout に `scripts/lib` を足した（この PR）。
- [x] 防ぐ: `scripts/check-sparse-imports.mjs`（check.sh と Lint）が、sparse-checkout の .mjs の相対 import 先が一覧に入っているかを見て、欠けたら落とす。直す前の design-doc.yml で落ちることを確かめた（この PR）。
- [x] 見つける: 呼ぶ側の PR の Design doc が赤になる（`check / design-doc`。この件は roumu-gimu-pack #132 で気づいた）。
