# 自動マージのあと main で起こすワークフローに手動起動の口が無く、Auto merge が赤になった（あわせて、枠詰まりで自動の PR の検査待ちが時間切れ）

- 種類: 公開・CI
- 場所: rekishi-narabe `.github/workflows/secret-scan.yml`・kawagoe-bousai `.github/workflows/automerge.yml`・carcassonne-research `scripts/merge_via_pr.sh`・`scripts/drift-check.mjs`
- 気づいた人: Claude（見回りが ci-failure の Issue を見つけた）
- 影響: rekishi-narabe #31「CI失敗: Auto merge（main）」（12/1 00:49 JST）。マージ（#30）はできていて、遊ぶ人への影響は無い。carcassonne-research #311「CI失敗: Human games（main）」（11/30 23:51 JST）。棋譜の取り込みの PR が入らず、次の回まで遅れた。

## 起きたこと
- rekishi-narabe：Auto merge が #30 をマージしたあと、`dispatch:` の `secret-scan.yml` を起こそうとして `HTTP 422: Workflow does not have 'workflow_dispatch' trigger` で止まった。ひな形（template/.github/workflows/secret-scan.yml）には `workflow_dispatch:` があるが、この写しには無かった。
- 全公開リポジトリ 250 本の automerge.yml と dispatch 先を見ると、同じ食い違いは rekishi-narabe だけ、ほかに kawagoe-bousai が無い `link-check.yml` を dispatch に書いていた（まだマージが無く赤になっていなかった）。
- carcassonne-research：Human games の `merge_via_pr.sh` が自動の PR の検査（test・Secret scan）を起こし、40 分待って「時間切れ」にした。11/30 夜は Actions の枠が詰まっていて、検査は 37〜44 分空きを待ってから動き、どちらも成功していた。

## 原因
- ひな形の automerge.yml に `dispatch: … secret-scan.yml`（11/17）・`link-check.yml` を足したとき、写しの側でその相手が workflow_dispatch を持つか・あるかを確かめる仕組みが無かった。
- merge_via_pr.sh の 40 分は、空き待ち（queued）と動いている時間を合わせて数えていた。

## なぜ見つからなかったか
- drift-check は「dispatch に secret-scan.yml が無い」は見ていたが、逆に「dispatch に書いた相手が無い・workflow_dispatch を持たない」は見ていなかった。
- 失敗するのはマージのあとだけで、PR の検査では出ない。
- merge_via_pr.sh のテストは、検査がすぐ終わる場合しか試していなかった。

## 対策
- [x] 直す: rekishi-narabe の secret-scan.yml に workflow_dispatch を足す（rekishi-narabe #32）
- [x] 直す: kawagoe-bousai の dispatch から無い link-check.yml を外す（kawagoe-bousai #4）
- [x] 直す: merge_via_pr.sh が空き待ち（50 分）と動き出してから（30 分）を分けて数える（carcassonne-research #315。テスト3件）
- [x] 防ぐ: `scripts/drift-check.mjs` が、automerge.yml の dispatch に書いたワークフローが無い・workflow_dispatch を持たないものを出す（この PR。rekishi-narabe の直す前の写しで出ることを確かめた）
