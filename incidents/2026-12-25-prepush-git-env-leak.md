# pre-push が GIT_* を残したまま自己テストを回し、作業中のリポジトリにごみコミット（ADR の削除など）を作って push した

- 種類: 検査の見逃し
- 場所: `.githooks/pre-push`、`scripts/check.sh`、自己テスト（`scripts/design-doc.mjs`・`scripts/dev-quality.mjs`・`scripts/red-first.mjs`）
- 気づいた人: 監督の巡回（push された ADR 削除のコミットを見つけた）
- 影響: 作業ツリーの repo に、自己テストが作ったごみコミット（`docs/decisions/` の ADR の削除など）が積まれ、そのまま push された。手元の repo の設定（`core.bare`・`user.name`）も書き換わっていた。

## 起きたこと
- 同じ日に別の担当も同じ事故に当たり、`design-doc.mjs` だけ直した（[2026-12-25-hook-git-env.md](2026-12-25-hook-git-env.md)、#1004・#1005）。この記録は、その直しがフックと `dev-quality`・`red-first` の自己テストには及んでおらず、再発を見る検査も無かった点を足したもの。
- 2026-12-25、worktree で `git push` すると、pre-push フックが `scripts/check.sh` を回した。
- 自己テストは一時ディレクトリに `git init` して `git -C <一時ディレクトリ> commit` するが、フックの環境に残っていた `GIT_DIR`・`GIT_WORK_TREE`・`GIT_INDEX_FILE` が `-C` より優先され、git が作業中の repo を指した。
- 一時ディレクトリで作ったファイルとの差が「削除」として作業中の repo にコミットされ、push された。

## 原因
- git は `GIT_DIR` などが環境にあると、`-C` や `cwd` で別の場所を指しても、そちらを無視して環境変数の repo を使う。フックには、これらが残って渡ることがある。
- フックも `check.sh` も自己テストも、リポジトリを指す `GIT_*` を外していなかった。「テストが作る git は自分の一時 repo だけを触る」という前提が、環境変数に守られていなかった。
- 再現（一時の repo で）：`GIT_DIR`・`GIT_WORK_TREE`・`GIT_INDEX_FILE` を付けて `node scripts/red-first.mjs --self-test` を回すと、一時ディレクトリでなく付けた repo に `git init`・`git config user.name t` が走り、`commit` が落ちる。素の実行では起きない。

## なぜ見つからなかったか
- CI とふだんの手元は、フックの外（環境変数なし）で `check.sh` を回すので、自己テストは通っていた。フック経由の環境は、どの検査も再現していなかった。
- 自己テストは「結果が合うか」だけを見て、「作業中の repo が変わっていないか」は見ていなかった。

## 対策
- [x] 直す: 自己テストの `git` 呼び出しで、リポジトリを指す `GIT_*` を外す（`scripts/lib/git-env.mjs` の `cleanGitEnv`、`design-doc.mjs`・`dev-quality.mjs`・`red-first.mjs` が使う）（この PR）。
- [x] 防ぐ: `.githooks/pre-push` と `scripts/check.sh` の頭で `git rev-parse --local-env-vars` の変数をすべて unset する（この PR）。
- [x] 防ぐ: `scripts/check-prepush-git-env.sh` が、`GIT_*` を付けて自己テストとフックを回し、使い捨ての repo のコミット・作業ツリー・設定が変わらないことを見る。Lint（`scripts/check.sh`）に載せた。直す前の版では落ち、直した版で通ることを確かめた（この PR）。
- [x] 直す: 手元の repo で書き換わっていた `core.bare` を `false` に戻した。
