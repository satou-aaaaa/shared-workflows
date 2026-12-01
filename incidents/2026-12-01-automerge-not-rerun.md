# 取り消した検査を流し直したのに、緑の写しの PR 28本が Auto merge されずに残った

- 種類: 手順の抜け
- 場所: 全ゲームの写しの PR（ひな形の共通部品を写す）と Auto merge
- 気づいた人: Actions の詰まりへの対応のスレッド（流し直しの後の数え直し）
- 影響: 日本時間 12/1 13:45〜14:19 に写しの PR 50本の検査を流し直した。15本はマージされたが、28本は緑のまま開いたまま残った。Auto merge を手で流し直してマージした。

## 起きたこと
- 11/30 夜、Actions の同時実行の枠が埋まったため、写しの PR の検査と Auto merge を取り消した（incidents/2026-12-01-ci-queue-template-sync.md）。
- 12/1 13:45、取り消した検査を10本ずつ流し直した。流し直す run は「PR の head のコミットの run」から探した。
- QA がもう緑だった PR は流し直す検査が無く、そのあとの Auto merge も取り消されたままだったので、何も起きずに残った。
- 14:19 に数え直して気づき、取り消された Auto merge を流し直した。28本がマージされた。

## 原因
- Auto merge は workflow_run で動くので、run のコミットは PR の head ではなく main になる。PR の head のコミットだけで探すと、Auto merge の run は見つからない。
- 止める・戻すの手順が手順書に無く、その場で書いたスクリプトで行った。

## なぜ見つからなかったか
- 流し直しのスクリプトは「流した組の run がすべて終わったか」だけを見ていて、PR がマージされたかは見ていなかった。

## 対策
- [x] 直す: 取り消された Auto merge を流し直し、緑の28本をマージした（この PR の前に手で）
- [x] 防ぐ: `scripts/actions-pause.sh` の resume が、PR の head の run と workflow_run の Auto merge を両方流し直す（この PR）
- [x] 防ぐ: 止める・戻すの手順を routines/ci-speedup.md の「枠が詰まったとき」に書いた。戻したあと、写しの PR がマージされたかを数える（手順4。この PR）
- [x] 見つける: 写しの PR が緑のまま残っても、Template sync の3時間ごとの merge が拾う（`.github/workflows/template-sync.yml`）
