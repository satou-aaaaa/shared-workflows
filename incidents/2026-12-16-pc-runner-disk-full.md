# E: が満杯で WSL が読み取り専用になり、PC ランナーが1時間以上ジョブを取れなかった

- 種類: 公開・CI
- 場所: PC の自前ランナー（E:\wsl の WSL ランナー8本）と watchdog（`ci-selfhost/wd/watchdog.ps1`）
- 気づいた人: 見回りの調べ（各サービスの Actions が「PC ランナー待ち」のまま動かない）
- 影響: 非公開サービス repo の検査・Deploy・Staging が1時間以上待ち。Actions の無料枠を節約するため CI_RUNNER で PC へ寄せていたので、逃げ場が無かった。

## 起きたこと
- E: の空きが 0GB になり、WSL の ext4 が書き込みに失敗して読み取り専用（emergency_ro）に落ちた。
- WSL 内のランナーの Listener は生きたままだが、ログも作業フォルダも書けずジョブを取れなかった。Windows 側のランナーは正常。
- watchdog は10分ごとに動き続け、結果は常に 0（正常）だった。

## 原因
- E: に Steam・古い作業ツリー（claude-worktrees 135GB など）が溜まり、空き容量を見る人も仕組みも無かった。

## なぜ見つからなかったか
- watchdog は「ランナーのプロセスがあるか」だけを見ていて、書き込めるかとディスクの空きを見ていなかった。プロセスが生きている限り正常に見えた。

## 対策
- [ ] 直す: E: に数十 GB の空きを作る → `wsl --shutdown` → 起動 → 必要なら e2fsck → `start-repo-runners.sh`（担当: satou さんの許可が要る削除を含むため朝のカード、期限: 2026-12-16）
- [x] 防ぐ: `ci-selfhost/wd/disk-guard.ps1`（E: の空き20GB未満と WSL への書き込み失敗を見つけて、ログ・旗ファイル・Issue に残す）を共有フォルダに用意した（`ci-selfhost/wd/disk-guard.ps1`。手順は incident の「見つける」）
- [ ] 見つける: watchdog.ps1 の最後に disk-guard.ps1 を呼ぶ1行を足し、DryRun で確かめる（担当: PC 上の作業セッション、期限: 2026-12-18）
