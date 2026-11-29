# GitHub Actions の内部エラーで落ちた2件が ci-failure の Issue になり、直すスレッドが立った

- 種類: 公開・CI
- 場所: hataraku-kigen（Post-deploy check）・magnitude-yomi（Auto merge）・共通部品 ci-failure-issue.yml
- 気づいた人: 監督の巡回
- 影響: main の CI 失敗の Issue が2件（hataraku-kigen #21・magnitude-yomi #11）約8時間開いたまま。監督が直すスレッドを立てたが、コードの問題は無かった。公開ページの差し戻しは起きていない。

## 起きたこと
- 2026-11-29 03:01〜03:03（UTC）、hataraku-kigen の Post-deploy check が「GitHub Actions has encountered an internal error when running your job.」で、magnitude-yomi の Auto merge が実行機の付かないまま（手順0）落ちた。同じ時刻に両方の CI failure issue の実行も実行機なしで落ちた。
- ログは残っておらず（BlobNotFound）、07:47〜07:50 の見回りがそれぞれ Issue を立てた。
- 監督の巡回が「公開後に壊れて差し戻したかも」と直すスレッドを頼んだ。調べると差し戻し PR は無く、失敗したジョブを再実行すると2件とも緑になった。

## 原因
- GitHub 側の一時的な障害。コードや設定の変更とは関係ない。
- ci-failure の Issue は、GitHub 側の失敗とコードの失敗を同じ書き方で知らせていたので、監督は直すスレッドを立てるしかなかった（監督の決まりの「一時的な失敗は再実行だけ」は、Issue から見分けられなかった）。

## なぜ見つからなかったか
- 共通部品は時間切れ（cancelled）は見分けていたが、内部エラー・実行機が付かない失敗は見分けていなかった。ログが残らないので、Issue のリンク先を開いても理由が分からなかった。

## 対策
- [x] 直す: 2件の失敗したジョブを再実行して緑にした（hataraku-kigen・magnitude-yomi。Issue は次の見回りで閉じる）。
- [x] 防ぐ: `.github/workflows/ci-failure-issue.yml` に、落ちたジョブが全部「実行機が付かないまま終わった」か注記が GitHub の内部エラー・接続切れのとき、Issue に「🛠 GitHub 側の一時的な失敗です。再実行だけをする」と書く判定を足した（この PR。今回の2件で出て、コードの失敗では出ないのを確かめた）。
- [x] 防ぐ: `routines/supervisor.md` 手順3に、その一文がある Issue は直すスレッドを立てず再実行だけを頼む、と足した（この PR）。
