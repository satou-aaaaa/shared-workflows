# PC のランナーを止める印（PAUSED）が付いたままで、非公開リポジトリの CI が約1時間待ちになった

- 種類: 権限・設定
- 場所: PC の自前ランナー（`watchdog.ps1`・`stop-runners.ps1`・`pause-all-ci.ps1`）・非公開サービス5本と coedoworks-site の CI
- 気づいた人: 調整役（Check が queued のまま）
- 影響: 12/29 01:26（JST）から、roumu-gimu-pack・skill-saiyo・zairyu-kigen・teigaku-hyoka・teigaku-flow・coedoworks-site の Check・Deploy が約1時間、始まらなかった

## 起きたこと
別の作業でランナーを止める操作が走り、PC に `PAUSED` の印が付いて WSL が止まった。watchdog は10分ごとに動いていたが、PAUSED を「意図した停止」と見て何もしなかった。runner-guard も watchdog から呼ばれるので動かなかった。手で起こし直して復旧した。

## 原因
PAUSED は付けた人が外すまで続く止め方で、「付けっぱなし」を知らせる仕組みも、誰がいつ付けたかの記録も無かった。健全性の見張りの「待ち行列のまま」は2時間で出る設計で、止まった直後には気づけない。

## なぜ見つからなかったか
watchdog・runner-guard・health-watch のどれも、PAUSED が残っていること自体を見ていなかった。止めるスクリプトは時刻・呼んだ人を書かなかった。

## 対策
- [x] 直す: ランナー11本を start-repo-runners.sh と runner-guard.sh で起こし直した（PC 上の作業。12/29。PAUSED は確認した時点で、誰かが消したあとだった）
- [x] 防ぐ: stop-runners.ps1・pause-all-ci.ps1 が PAUSED に時刻・呼んだ人・理由を書く（PC の `E:\actions-runner`。バックアップ `.bak-20261229`。この PR に写しを置かない）
- [x] 見つける: watchdog が、PAUSED が2時間以上残っていたら watchdog.log に1時間に1回書き、PAUSED-ALERT.txt を作る（PC の `watchdog.ps1`、バックアップ `.bak-20261229`。試運転 -DryRun は通した。警告そのものは PAUSED を付けた状態ではまだ試していない。手順は `routines/ci-budget.md`「自前ランナー」）
- [x] 見つける: PC が止まっていても動くクラウド側の見張りを足した。非公開リポジトリの queued が45分を超えると Issue を立てる（`.github/workflows/queue-watch.yml`・`scripts/ci-queue.mjs`。30分ごと。この PR）
- [ ] 見つける: 警告を実際に出して確かめ、PAUSED-ALERT.txt があるとき、健全性の見張りの PC 側（`scripts/health-watch-pc.sh`）が印の note に載せ、Issue の先頭に出す（担当: 毎日の改善の回（shared-workflows）、期限: 2027-01-09）
