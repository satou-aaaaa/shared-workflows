# CI failure sweep が GitHub の 500 を1回受けただけで「鍵の権限が無い」と誤って赤になった

- 種類: 公開・CI
- 場所: shared-workflows の `scripts/ci-failure-sweep.mjs`（CI failure sweep）
- 気づいた人: 監督の巡回（2026-12-07）
- 影響: shared-workflows #779「CI失敗: CI failure sweep（main）」が立った。carcassonne-research の見回りがその回は起きなかった。直すことの無い Issue を見る手間が1件増えた。

## 起きたこと
- 2026-12-07 14:14 JST、push で動いた CI failure sweep が carcassonne-research の見回り（workflow_dispatch）を起こそうとして、GitHub から 500 を1回受けた。
- スクリプトは読み直さず、「鍵に Actions の書き込みが要る」と書いて exit 1 にした。鍵の権限は 12/2 に足し済みで、問題は無かった。
- 失敗したジョブを再実行して緑になった（同じ実行の run_attempt 2）。

## 原因
- 起こす呼び出し（POST …/dispatches）だけ、`gh-api.mjs` の読み直し付きの api() を通さず fetch を直に使っていて、5xx を読み直していなかった。
- 失敗の理由を応答のコードで分けず、どの失敗も「鍵の権限か呼び出し側の抜け」と書いていた。

## なぜ見つからなかったか
- 12/2 に入れたとき、失敗は 403（鍵の権限）しか起きておらず、GitHub 側の一時的な失敗の場合を考えていなかった。self-test は起こすリポジトリの選び方しか見ていなかった。

## 対策
- [x] 直す: 失敗したジョブを再実行して緑にした（2026-12-07）。#779 は次の成功で自動で閉じる。
- [x] 防ぐ: `dispatchWithRetry` が 5xx と接続の失敗を間をあけて3回まで試す。理由を応答のコードで分け（5xx→GitHub 側の一時的な失敗／401・403→鍵／404・422→呼び出し側）、GitHub 側の失敗だけなら赤にしない（30分ごとの次の回でまた起こす）。GitHub の手引き Troubleshooting the REST API・Best practices for using the REST API の「5xx は間をあけて試し直す」に合わせた。この PR
- [x] 見つける: `--self-test`（Lint）が 500→204・5xx 3回・403・404 の分け方を調べる。この PR
