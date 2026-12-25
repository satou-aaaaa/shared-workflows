# PC の WSL に書き出しの道具を入れたら E: が満杯になり、WSL と WSL の CI ランナー3台が約15分止まった

- 種類: 公開・CI
- 場所: satou さんの PC（E:\wsl の WSL Ubuntu-24.04・`ci-selfhost/disk-guard.ps1`）、スレッド「PC で書き出しを進める」
- 気づいた人: 同じスレッドの担当（WSL のコマンドが Wsl/Service/CreateInstance/E_FAIL で返らなくなった）
- 影響: 12/25 15:10〜15:25 JST ごろ、WSL が起動せず、WSL の CI ランナー3台（actions-runner・actions-runner2・actions-runner-light）がジョブを取れなかった。Windows のランナー2台は動いていた。

## 起きたこと
- 12/24 19:08 から disk-guard が「E: free 19.5GB (< 20GB)」を出し、旗ファイルと Issue #982 が立っていた。
- 12/25、解説動画の書き出しを PC で試すため、WSL に conda の環境（約2GB）と VOICEVOX（約1.9GB）などを入れ始めた。ほかの作業の書き込みも重なり、E: の空きが 0GB になった。
- WSL が起動しなくなった。E:\wsl-crashes-old（10/24 の古いクラッシュ記録 7.2GB）を G:\_ごみ箱\2026-12-25\ へ移し（削除はしていない）、`wsl --shutdown` のあと入れた物を取り除き、watchdog の予定タスクを回してランナー3台が戻った。

## 原因
- disk-guard は「満杯に近い」をあとから知らせるだけで、大きな物を入れる作業の前に空きを確かめる決まりも道具も無かった。WSL の中に入れた分が E: を減らすことも、手順書に書かれていなかった。

## なぜ見つからなかったか
- 旗ファイルと Issue #982 は、ランナーを見る人に向けたもので、PC で別の作業を始めるスレッドは読まない。始める前の確認の手順が無かった。
- 2026-12-16-pc-runner-disk-full.md と同じ種類（E: の満杯）が30日以内に2件目。前回の対策は「見つける」だけで、「始める前に止める」が無かった。

## 対策
- [x] 直す: E: の空きを 7.2GB に戻し、WSL を再起動して WSL のランナー3台を起動した（`watchdog.ps1 -DryRun` で3台とも alive を確認）
- [x] 防ぐ: `ci-selfhost/space-preflight.ps1` を足した。入れる量の見込みを渡すと、入れたあとの空きが基準（20GB）を下回るか、旗ファイルが立っていれば NG（終了コード1）を返す。自己テスト（12/24・12/25 の状態は NG）を `scripts/check.sh` と Lint で回す（この PR）
- [x] 防ぐ: `routines/known-limits.md` の「satou さんの PC で動かすコマンド」に、1GB を超えるものを入れる前に space-preflight を回し、NG なら始めない、を1行足した（この PR）
- [ ] 弱める: E: の空きを基準の 20GB 以上に戻す（何を移すか・消すかは satou さんの判断。担当: 監督の巡回、期限: 2027-01-08）

## 再発防止の確かめ方
- `powershell -File ci-selfhost/space-preflight.ps1 -SelfTest`（Lint）。12/25 の E: で `-NeedGB 5` を回すと NG、G: なら OK になる。
