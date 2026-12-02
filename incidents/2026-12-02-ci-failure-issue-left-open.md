# 緑に戻ったのに CI失敗の Issue が11時間開いたままで、直すスレッドが立った

- 種類: 公開・CI
- 場所: 共通部品 `.github/workflows/ci-failure-issue.yml`（見回り）・各リポジトリの呼び出し側の `schedule`・`routines/supervisor.md` 手順3
- 気づいた人: 見回り（2026-12-02 10:01 JST）
- 影響: carcassonne-research #332「CI失敗: test（main）」が、2026-12-01 23:42 JST に立ってから、test が5回続けて緑になったあとも開いたままだった。直すことが無いのに直すスレッドが1つ立った。同じ時期に sandbox・ganseki-nakama・gurafu-minuki・magnitude-yomi の Issue も開いたままだった。

## 起きたこと
- 7fbf7df（ドイツ語の訳の足りない文）で test が落ち、Issue #332 が立った。次のコミットから test は緑。
- Issue を閉じるのは各リポジトリの6時間ごとの見回り（cron `29 */6`）だけ。その回が 2026-12-01 02:48 UTC を最後に22時間1回も動かず、閉じなかった。
- workflow_dispatch で見回りを起こしたら、2分で #332 が閉じた。

## 原因
- 成功の知らせ（workflow_run の success）ではジョブを起こさず、閉じるのを schedule の見回りだけに任せていた（実行機の枠を空けるため。2026-11-19 #530）。
- GitHub は混むと schedule の回を遅らせ・落とす（公式 https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule 「If the load is sufficiently high enough, some queued jobs may be dropped.」）。11/27〜12/1 は1日4回のはずが2回で2時間以上遅れ、12/1 は全リポジトリで止まった（Template sync・Selfplay watch の schedule も同じ）。
- 前の件（incidents/2026-11-24-freshness-schedule-dropped.md）は Freshness だけに控えの cron を足し、ほかの schedule 頼みの仕組みを見直さなかった。

## なぜ見つからなかったか
- 見回りの回が来ないことを見る仕組みが無かった。
- 監督の手順3は「開いた Issue → 直すスレッド」で、最新の実行がもう緑かを先に見る段が無かった。
- 日付またぎ（incidents/2026-12-01-qa-month-start.md・2026-12-01-qa-midnight-crossing.md）とは別の種類。落ちた中身は訳の足りない文で、次のコミットで直っていた。

## 対策
- [x] 直す: carcassonne-research の見回りを workflow_dispatch で起こし、#332 を閉じた（2026-12-02 10:08 JST）。
- [x] 防ぐ: `.github/workflows/ci-failure-sweep.yml`・`scripts/ci-failure-sweep.mjs` が、このリポジトリの main への push（1日に何回もある）と4時間ごとに、開いた ci-failure の Issue のあるリポジトリのうち見回りが3時間以上動いていないものだけ、見回りを workflow_dispatch で起こす。起こせなければ赤になり Watch failures が Issue にする。決め方は `--self-test`（Lint・check.sh）。この PR
- [x] 見つける: `routines/supervisor.md` 手順3に「直すスレッドを頼む前に、題のワークフローの main の最新の実行が緑なら見回りを起こすだけ」を足した。この PR
