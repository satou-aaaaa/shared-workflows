# pre-push フックから design-doc の自己テストを回すと、呼び出し元のリポジトリを壊した（core.bare・user.name・ゴミコミット）

- 種類: 動作
- 場所: `scripts/design-doc.mjs` の自己テスト・`.githooks/pre-push`
- 気づいた人: 依頼（12/25）で jusho-kakuzuke の直しをした担当（`git worktree` から push した）
- 影響: 共有クローンの `.git/config` に `core.bare=true`・`user.name=t` が残り、`git status` が「作業ツリーが無い」で失敗した。worktree のブランチに「base」というゴミコミットができ、一度 push された（自分のブランチを作り直して上書きして直した）。

## 起きたこと
- pre-push フックは git が `GIT_DIR` などを入れた環境で動く。自己テストはその環境のまま `git -C <一時の場所> init` を回したため、一時の場所でなく呼び出し元のリポジトリに `init`・`config`・`commit` が当たった。

## 原因
- git へ渡す環境から `GIT_DIR`・`GIT_WORK_TREE` 等を外していなかった。`-C` は `GIT_DIR` が入っていると効かない。

## なぜ見つからなかったか
- 手元で普通のシェルから回すと `GIT_DIR` が無く、必ず通った。フックの中でだけ起きる。

## 対策
- [x] 直す: （#1004）`scripts/design-doc.mjs` の git 呼び出しすべてで `cleanEnv()`（GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE など）を外して渡す。壊れた共有クローンの `core.bare`・`user.*` を消した。
- [x] 防ぐ: （#1004・`scripts/design-doc.mjs` の自己テスト）自己テストに「git へ渡す環境に GIT_DIR・GIT_WORK_TREE を入れない」を足した。

## 再発防止の確かめ方
- `node scripts/design-doc.mjs --self-test`（Lint）。
