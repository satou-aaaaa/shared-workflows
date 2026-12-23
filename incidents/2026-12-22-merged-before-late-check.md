# 画面の磨き込みの PR を、あとから現れる検査（design-doc）を待たずにマージし、main が基準超えで赤くなった

- 種類: 検査の見逃し
- 場所: satou-aaaaa/yosoku-game #77（マージ）・`scripts/pr-merge.mjs`（マージの判定）・yosoku-game の `docs/refactor-baseline.json`（整える点数の基準）
- 気づいた人: 次の PR（#79）の CI（`check / design-doc` の赤）
- 影響: main が「整える点数が基準より悪くなった」状態のまま数十分あった（public/app.js 99.2→109.5、src/worker.js 83.6→88.4）。本番の動きへの影響は無い。

## 起きたこと
- #77 は `check` と `ui-rules` が緑になった直後にマージした。そのとき check-runs には `check / design-doc` がまだ現れていなかった（再利用ワークフローの後続ジョブは、前のジョブが終わってから現れる）。
- 次の PR で `check / design-doc` が赤になり、#77 の時点で app.js が基準を超えていたと分かった。同じ時間帯に別の PR（横展開）も worker.js を増やしていた。

## 原因
- 判定が「いま見えている検査が全部緑か」だけで、「後から現れる検査があるかもしれない」を考えていなかった。
- 整える点数（refactor-scan）は手元の `npm test` に入っておらず、push 前の確認の一覧（AGENTS.md）にも無かったので、手元では気づけなかった。

## なぜ見つからなかったか
- 手でマージした（`pr-merge.mjs` を通さなかった）うえ、`pr-merge.mjs` を通しても同じ穴があった（全部終わった直後は「全部緑」に見える）。

## 対策
- [x] 直す: app.js から文を作る部分（`public/q-view.js`）とグラフの描画（`public/trend-svg.js`）、worker.js から運営の問いの操作（`src/admin-questions.js`）と公開の問いの道（`src/question-routes.js`）を別ファイルに分け、点数を基準より下げて基準を書き直した（yosoku-game #79。app.js 84.2・worker.js 73.6）
- [x] 防ぐ: `scripts/pr-merge.mjs` は、最後の検査が終わってから90秒は「待ち（終了コード2）」にする。後から現れる検査を待つ（この PR。自己テストに2件足した）
- [x] 防ぐ: yosoku-game の AGENTS.md「push する前の確認」に、design-doc と refactor-scan の確認コマンドを足した（yosoku-game #79）
