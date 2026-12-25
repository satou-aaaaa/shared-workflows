# last-tell-godot の CI失敗 Issue 4件が、緑に戻っても閉じなかった（見回りが一度も動かない呼び出しだった）

- 種類: 見回りの見落とし
- 場所: last-tell-godot の `.github/workflows/ci-failure-issue.yml`（呼び出し側）。共通部品 `ci-failure-issue.yml`・`scripts/ci-failure-sweep.mjs`・`scripts/drift-check.mjs`
- 気づいた人: 依頼（12/25）で Issue #871 の赤を調べて分かった
- 影響: #290（Soak）・#306（qa）・#329（Merge sweep）・#336（playtest）が、main が緑に戻ったあとも開いたままだった。見る人が「まだ赤」と誤読する。

## 起きたこと
- 呼び出し側に `workflow_run` しか書いておらず、`schedule`（6時間ごとの見回り）も `workflow_dispatch` も無かった。Issue を閉じるのは見回りの回だけなので、一度も閉じなかった。`workflow_run` の success は仕様でジョブを飛ばす（#530）。
- 共通の sweep（ci-failure-sweep.mjs）も、このリポジトリの Issue を見つけられず（検索の対象外）、`workflow_dispatch` が無くても起こせなかった。

## 原因
- 見回りを足したあとの最初の実行も赤だった。共通部品が呼び出し側の `workflows: [...]` の行を「行末が ] で終わる」前提で読んでおり、last-tell-godot は名前のあとに説明のコメントがあって読めなかった（「見張る名前を読めませんでした」）。共通部品を、行末のコメントを許す読み方に直した。
- ひな形には schedule・workflow_dispatch があるが、last-tell-godot は非公開で、ひな形の写し先（game・app）でなく、drift-check（game・app だけを読む）の対象外だった。呼び出し側を手で書いたときの抜けを見る所が無かった。
- 12/20 の contents: read の件で同じファイルを直したときも、見回りの有無は見なかった。

## なぜ見つからなかったか
- drift-check は schedule の有無を見るが、対象は game・app のみ。健全性の見張り（health-watch）は非公開も読むが、「見回りが無い」型を持っていなかった。

## 対策
- [x] 直す: last-tell-godot に schedule・workflow_dispatch・checks: read を足した（last-tell-godot #338）。
- [x] 防ぐ: `scripts/sibling-patterns.json` に `ci-failure-issue-no-patrol` を足し、健全性の見張りが非公開・app・game の ci-failure-issue.yml に schedule か workflow_dispatch が無ければ Issue にする（`scripts/health-watch.mjs` の self-test）。
- [x] 見つける: ci-failure sweep が、repos.txt の private を1本ずつ読んで Issue を集める（`scripts/ci-failure-sweep.mjs` の privateIssues と self-test）。12/25 の実行で、鍵 TEMPLATE_SYNC_TOKEN は非公開12本すべてで Issues を読めないと分かった。読めない非公開リポジトリは、Actions の権限だけで、見回り（workflow_dispatch）を6時間おきに起こす形にした（見回りの無いものは飛ばす）。鍵に Issues: Read を足せば、Issue のあるものだけ起こせる（satou さんの手が要る・未実施）。

## 再発防止の確かめ方
- `node scripts/health-watch.mjs --self-test`（Lint）。片方でも欠けた呼び出しが知らされることを見る。
