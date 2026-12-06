# 失敗した Auto merge を再実行して緑にしたのに、CI失敗の Issue が8日開いたままだった

- 種類: 公開・CI
- 場所: 共通部品 `.github/workflows/ci-failure-issue.yml`（見回りの閉じ方）・magnitude-yomi
- 気づいた人: 監督の巡回（2026-12-07）
- 影響: magnitude-yomi #11「CI失敗: Auto merge（main）」が 2026-11-29 から開いたまま。直すことが無いのに直すスレッドが1つ立った。

## 起きたこと
- 2026-11-29 12:01 JST、magnitude-yomi の Auto merge（実行 46218432696）が GitHub 側の一時的な失敗で落ち、#11 が立った。
- 同じ実行を再実行して緑になった（run_attempt 2）。11/29〜11/30 の Auto merge も6回とも緑。
- それでも #11 は閉じず、見回りを何度起こしても開いたままだった。

## 原因
- 見回りは main の最新の実行が成功でも、「（成功の印）」の手順が動いた成功（本当にマージした成功）しか数えない（マージしない成功で、マージの失敗の Issue を閉じないため。kimari-sagashi #9）。
- 再実行の回は、PR がもうマージ済みで印の手順が飛ばされた。後の6回も、マージする PR が無く印が動かなかった。magnitude-yomi は PR が少なく、次に本当にマージが起きるまで閉じない形だった。
- 知らせた失敗の実行そのものが再実行で緑になったかは見ていなかった。再実行は同じ実行 ID のまま run_attempt が増え、結論は最後の回のものになる（公式 https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs ）。

## なぜ見つからなかったか
- 成功の印の決まりを入れたとき（kimari-sagashi #9）は、新しい実行で閉じることだけを考え、再実行で直った場合を確かめなかった。
- 11/29 の件（incidents/2026-11-29-github-internal-error-as-ci-failure.md）は「再実行して緑になるか見る」と書いたが、緑になったあとに閉じるかは確かめなかった。

## 対策
- [x] 直す: magnitude-yomi #11 を閉じた（2026-12-07）。
- [x] 防ぐ: `.github/workflows/ci-failure-issue.yml` の見回りが、成功の印より先に、Issue に書いた最後の失敗の実行を見る。再実行（run_attempt 2 以上）で成功になっていれば閉じる。この PR
- [x] 見つける: 閉じない Issue は `scripts/next-actions.mjs` の「N日直されていない CI 失敗」に出て、監督が直すスレッドを頼む（`routines/supervisor.md` 手順3）。今回もこれで見つかった。
