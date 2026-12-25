# drift-check が、時計を止めているゲームの QA にも「QA が時計を止めていない」と出した

- 種類: 検査の見逃し
- 場所: `scripts/game-patterns.mjs` の `clockUnpinned`（drift-check の `qa:clock-unpinned`）
- 気づいた人: 新作 dosha-zencho・tsumi-dore の PR #1 を出す前の drift-check（12/25）。rokuyo-yomi・yuki-yomi でも同じ表示だった
- 影響: 時計を止めているゲームの手元の drift-check に、毎回「止めていない」と出た。本当に止めていないゲームと見分けがつかず、出た行を読み飛ばす癖がつく。ゲームの動きと CI には影響なし。

## 起きたこと
- sync-template が時計を止める所に入れる目印（PIN_MARK）は `//` のコメント。`clockUnpinned` は、コメントを取り除いた文を `pinClock` に渡していたので、止めたあとの QA でも目印が見えず、「まだ止められる」と読んだ。

## 原因
- `pinClock` は目印の有無で「もう止めた」を見分ける。目印がコメントなのに、コメントを除いた文で呼んだ。
- 試験は「止めていない QA → 止めたあと pinClock は何もしない」までで、「止めたあとの QA を clockUnpinned が止めていないと言わない」を見ていなかった。

## なぜ見つからなかったか
- 配った直後は、止めていないゲームだけが出る一覧を読んで直していた。止めたゲームが誤って出ても「配り途中」と読めた。

## 対策
- [x] 直す: `clockUnpinned` が、目印は元の文で見て、そのほかはコメントを除いて見る。yuki-yomi・tsumi-dore の qa/run.mjs で false になる。
- [x] 防ぐ: `scripts/check-game-patterns.mjs`（check.sh・Lint）の時計の試験に「止めたあとの QA は clockUnpinned が false」を足した。直す前は5件落ち、直したあとは0件。
- [x] 見つける: 検査関数は「書きかえ後の文」でも試験する決まりにした（`scripts/check-game-patterns.mjs` の時計の試験の1行）。

## 再発防止の確かめ方
- `node scripts/check-game-patterns.mjs`（Lint）。
- 直す前に落ちることの確かめ方: `git stash -- scripts/game-patterns.mjs` で直しを外して `node scripts/check-game-patterns.mjs | grep -c ✗` が5、戻して0。
- [x] 防ぐ（フック）: `.githooks/pre-push` が GIT_DIR などを外す。worktree から push すると、フックの中の GIT_DIR のせいで check.sh の design-doc の試験が /tmp でなく作業フォルダに commit を作り、index を壊した（この PR を最初に出したときに起きた。ブランチごと作り直した）。
