# 静かな故障の見張りと、見つけたあとの手順（Issue「健全性の見張り」が開いたとき）
<!-- style: v1 -->

## 目的
全リポジトリのワークフローが「黙って止まる」ことを、人が気づく前に機械で見つけ、直したあと同じ種類が二度と起きないようにする。
（2026-12-15 satou さん「こういった問題を洗い出し、発見する仕組みを。再発防止も」。きっかけは incidents/2026-12-15-silent-failures-not-detected.md）
法令の改正は別の見張り（Freshness）が見る。法令と決めごとがぶつかる件は「法令を優先する」（dev-flow.md「法令を優先する」）。

調べた要点と出典（2026-12-15）:
- 見張るのは原因でなく症状（動いていない・成功が無い）。Google SRE Book「Monitoring Distributed Systems」 https://sre.google/sre-book/monitoring-distributed-systems/
- 定期の作業は「動かなかった」ことを見張る（デッドマンスイッチ）。見張り自身も別の道（PC と Actions）でお互いに見張る。
- 支払い上限の失敗は、ジョブが始まらず注記だけが付く（GitHub の Billing の説明と community discussions）。失敗した実行のジョブ数 0 を見分けに使う。
- 公開リポジトリは60日 push が無いと定期実行が自動で止まる（GitHub Docs「Events that trigger workflows」の schedule）。state が disabled_inactivity のものを見る。
- 失敗を早く見つけて直す速さが DORA の指標（変更の失敗率・回復までの時間）。

## 使う道具
- 見張り本体：`scripts/health-watch.mjs`（`--self-test` は Lint）。Actions の `health-watch.yml`（毎日 09:41・21:41 JST。公開リポジトリなので無料）が全リポジトリを読み、Issue「健全性の見張り」を開け閉めする。
- PC 側：`scripts/health-watch-pc.sh`（6時間ごと。node・gh が無いなど飛ばすときは理由つきの印を送り、止まっている Issue の先頭に理由が出る。動いた印 `health-ping.yml` を送り、Actions の見張りが止まっていないか見る）。
- 横展開の型：`scripts/sibling-patterns.json`（前に直した形が他に残っていないか見る正規表現。直したら足す）。
- 通知：Claude はプロジェクトチャットのカード。ほかの AI・人は [tool-map.md](tool-map.md) の置き換え先。

## 手順
1. 開いている Issue「健全性の見張り」（または「…が止まっている」）の表を上（重さ「高」）から読む。
2. 行ごとに、下の表で次にすることを決める。

   | 種類 | 意味 | すること |
   | --- | --- | --- |
   | disabled | 定期実行が止められている | `gh workflow enable <ファイル> -R satou-aaaaa/<repo>`。公開リポジトリが60日 push なしで止まったなら、空でなく意味のある更新を入れる |
   | never-succeeded | 一度も成功していない | そのリポジトリの最新の実行のログを読み、原因を直す。直らないなら Issue に原因と期限を書く |
   | stale-schedule | 定期なのに成功が止まっている | 最新の実行を見る。失敗なら never-succeeded と同じ。実行が無いなら schedule の落ちか止められている（disabled を見る） |
   | no-jobs | 失敗した実行にジョブが無い | 支払い上限か workflow file の誤り。`runs-on` を自前ランナー（`vars.CI_RUNNER`）に切り替えられる形にし、YAML の重なり・誤りを直す（`actionlint` を手元で回す） |
   | red-persistent | 失敗のまま24時間以上 | 担当に伝えて直す（supervisor-ci-fix の手順） |
   | stuck-queued | 2時間以上待ち行列 | 自前ランナーが落ちている。PC の watchdog と WSL を見る（ci-budget.md「自前ランナー」） |
   | dup-key | YAML に同じキーの重なり | 1つにまとめる。そのリポジトリの `test/workflows.test.js` を入れる |
   | sibling | 前に直した形が残っている（横展開漏れ） | そのリポジトリで同じ直しをする。直し方は行の「元の記録」の incidents |
   | 確かめられなかった | 鍵の権限・時間の予算・API の失敗 | 「問題なし」ではない。鍵（TEMPLATE_SYNC_TOKEN）の権限と予算（BUDGET_SEC）を見る |
   | どれにも当たらない | | 止めて、Issue（ラベル needs-decision）に状況を書く |

3. お客様の個人データが漏れたかもしれない・サービスが止まってお客様に影響が出ているときは、先に [incident-response.md](incident-response.md) の手順（法令の期限と連絡の雛形）に従う。
4. 直したら `incidents/` に記録する（[common.md](common.md)「問題が起きたら」）。「見つける」の対策には、この見張りの種類か `sibling-patterns.json` の型を足す。
5. 型を足したら `node scripts/health-watch.mjs --self-test` を回し、行の増える場合は test を1つ足す。
6. 次の見張りの回（最大12時間後）で Issue が閉じるか見る。閉じなければ手順 2 に戻る。

## 見張りが止まったとき
| もし | すること |
| --- | --- |
| Issue「健全性の見張り（Actions の見張り）が止まっている」 | Actions の `Health watch` を workflow_dispatch で起こし、失敗なら ログを読む。TEMPLATE_SYNC_TOKEN の期限・schedule が止められていないか見る |
| Issue「健全性の見張り（PC の見張り）が止まっている」 | PC の電源・WSL・タスクスケジューラ「LAST TELL runner watchdog」・`gh auth status` を順に見る。直るまで Actions の見張りだけで足りる |
| Issue「健全性の見張り（template-sync.yml の sync）が止まっている」 | 毎晩の配布が36時間飛んでいる。実行（Actions の Template sync）の「きっかけ」の cron と、sync ジョブの `if`（`github.event.schedule == '40 17 * * *'`）を見る。GitHub の定期実行は混むと3〜6時間遅れ、実際に 12/14〜12/22 の sync は 17:40 UTC でなく 20:28〜23:47 UTC に動いた（遅れだけなら Issue は出ない。36時間飛んだときだけ出る）。急ぐときは `template-sync.yml` を workflow_dispatch で起こす（`only` に対象のゲームを入れると、そのゲームだけ） |
| 両方 | 手で `node scripts/health-watch.mjs --gh` を回して表を見る |

## PC を長く切って留守にするとき
PC が切れると、PC の印（health-ping）が止まり、自前ランナー待ちの実行は「待ち行列のまま」になる。本当の故障と区別がつかず知らせが埋もれるので、留守の間だけその2つを止める。
1. `scripts/pc-away.json` の `until`（YYYY-MM-DD）と `reason` を書き、PR でマージする。
2. `until` の日の終わり（日本時間）を過ぎると、自動で元に戻る。直し忘れても知らせが戻る。
3. 止めるのは「PC の見張りが止まっている」の Issue と、表の `stuck-queued` の行だけ。Actions の見張り・ほかの種類（never-succeeded・stale-schedule・red-persistent など）は止めない。止めた件数は Issue の本文に出る。
4. PC が戻ったら、watchdog が health-watch-pc.sh を呼び、印が出たことを Issue の閉じで確かめる。早く戻ったなら `pc-away.json` を消す。

## 完了条件
- Issue「健全性の見張り」が閉じている（次の回で見つけたものが0件）。確かめ方：Issue の最終確認の時刻が12時間以内。
- 直した件ごとに incidents/ の記録と、見つける仕組み（種類・型）の足しがある。

## やってはいけないこと
- 見張りを止めない・間隔を空けない・「確かめられなかった」を問題なしとして飛ばさない。
- 通すためだけに型・しきい値をゆるめない（ゆるめるなら理由を incidents に書く）。
- 鍵・パスワードを Issue やログに書かない。
