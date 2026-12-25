# PC の見張りの印（health-ping）が一度も成功しないまま8日たった。PC を長く切る留守では、同じ形の知らせが何度も出て本当の故障が埋もれるおそれがあった

- 種類: 見回りの見落とし
- 場所: shared-workflows の `scripts/health-watch-pc.sh`（PC の watchdog.ps1 から呼ぶ予定だった）、`scripts/health-watch.mjs --check-fresh`
- 気づいた人: 見張り自身（Issue「健全性の見張り（PC の見張り）が止まっている」）。依頼（12/23）で今の状態を確かめた
- 影響: 12/15 から PC の側の見張り（見張りの見張り）が無かった。Actions の見張りだけで足りていたので、故障の見逃しは見つかっていない。

## 起きたこと
- 12/15 に健全性の見張りを入れたとき、PC の watchdog.ps1 から health-watch-pc.sh を6時間ごとに呼ぶ1行だけが、PC のファイルの上書きなので satou さんの確認待ちになり、期限（12/18）を過ぎても入らなかった。
- そのため health-ping.yml は一度も動かず、Issue が12/15 から開いたままになった。
- PC を2週間ほど切ると、この Issue と「待ち行列のまま」の行が、故障でないのに続けて出る見込みだった。

## 原因
- 実際の原因は、PC の WSL に node が無く、呼ぶ側が「どれかが無いので飛ばす」と1行ログに書くだけで、ログも WSL の中にしかなかったこと。
- 手順書の「PC に1行足す」を、人の確認が要る手順として「未了」と書いたまま、期限が過ぎても進める担当と督促の仕組みが無かった。
- PC を長く意図して切る（留守）という普通の使い方を、見張りが知らなかった。

## なぜ見つからなかったか
- 「見張りの見張り」は片方（Actions → PC）しか動かず、PC → Actions の側は動いたことが無いのを「まだ入れていない」と区別する所が無かった。Issue 自体は正しく出ていたが、未了の理由と期限が Issue に書かれていなかった。

## 対策
- [x] 直す: 留守の設定 `scripts/pc-away.json` を足し、期限まで「PC の見張りが止まっている」と待ち行列だけを止めた（期限で自動で戻る・他の種類は止めない）。
- [x] 防ぐ: `health-watch.mjs` に留守の判定（loadAway・awayActive・applyAway）と self-test を足した。設定の形がおかしければ黙って無視せずエラーにする。`routines/health-watch.md` に留守の手順を足した。
- [x] 見つける: 呼ぶ1行は12/15から PC の start-repo-runners.sh にあったが、WSL に node が無く毎回飛ばされ、ログも WSL の中にしかなかった。12/23 に、ログを E:\wsl\health-watch.log にも書く・node をランナーの道具置き場から借りる・WSL の gh が未ログインなら Windows の gh.exe を使う、の3つを入れ、同日 health-ping が成功して #872 が閉じた。
- [x] 防ぐ: 見張りが「飛ばした」理由を Issue に出す。health-watch-pc.sh が node・gh が無いときは理由つきの印（health-ping の note。成功の印にならない）を送り、止まっている Issue の先頭に書く（`scripts/health-watch-pc.sh`・`scripts/health-watch.mjs` の skipNote の self-test、2026-12-25）。

## 再発防止の確かめ方
- `node scripts/health-watch.mjs --self-test`（Lint）。留守の期限内は待ち行列だけが消え、期限後は戻ることを見る。
