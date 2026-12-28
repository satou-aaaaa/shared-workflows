# 有料サービスの deploy・backup・watch が支払い上限で12/10から止まっていたのに、5日間だれも気づかなかった（見つける仕組みが無かった）

- 種類: 見回りの見落とし
- 場所: 非公開の有料サービス群（teigaku-flow・roumu-gimu-pack・teigaku-hyoka・skill-saiyo・yosoku-game・zairyu-kigen・会社HP）と共通部品 coedo-kit の Deploy・Backup・Watch のワークフロー
- 気づいた人: satou さんの依頼で調べた日（12/15）の調査
- 影響: 本番・お客様への影響は見つかっていない（受付は閉じたまま）。ただし Backup は一度も成功しておらず、Deploy と Watch は12/10から動いていなかった。同じ日に、design-doc.yml の `with:` の重なりが1サービスだけ直って横展開が漏れていたことも見つかった。

## 起きたこと
- 12/10 に非公開リポジトリの Actions の無料枠・支払い上限で、`runs-on: ubuntu-latest` のワークフローが始まらなくなった。自前ランナーへの切り替え（`vars.CI_RUNNER`）は Check など一部にしか入らず、Deploy・Backup・Watch は ubuntu-latest のまま残った。
- 失敗した実行にはジョブが無く、ログも出ない。ci-failure の Issue も立たなかった（非公開の商用アプリは ci-failure の共通部品を入れていない）。
- 12/14 の `with:` の重なりも、直したのは1サービスだけで、ほかのサービスに同じ形が残っていないかを機械で探す所が無かった。

## 原因
- 「ワークフローが動き続けているか」を見る仕組みが無かった。見ていたのは「失敗したか」（ci-failure）と使用量（actions-usage）だけで、動かなかった（実行が始まらない・成功が止まる）ことは、どの検査の対象でもなかった。
- 直した形（`runs-on` の切り替え・`with:` の重なり）を、他のリポジトリに広げたかを機械で確かめる所が無く、広げ漏れは人の記憶に頼っていた。

## なぜ見つからなかったか
- 巡回・監督の点検は、失敗した実行・開いた Issue を見る作りで、実行が無い・成功が止まったことは出ない。支払い上限の失敗は「ジョブが無い失敗」で、通常の失敗の通知にも載らない。

## 対策
- [x] 直す: 止まっていた各サービスの deploy・backup・watch の切り替えと `with:` の重なりは、[2026-12-15-deploy-backup-watch-on-github-runner.md](2026-12-15-deploy-backup-watch-on-github-runner.md) で直した。この記録は「なぜ5日間気づかなかったか」＝見つける仕組みの欠けを扱う（残りの ops-backup の ubuntu-latest 固定は health-watch が見つけた。直したあと Issue が閉じるのを確かめる）。
- [x] 防ぐ: `scripts/sibling-patterns.json` に「前に直した形が他に残っていないか」の型を足し、health-watch が全リポジトリで見る（`scripts/health-watch.mjs` の sibling・dup-key。この PR）。直した件は incidents の「防ぐ」に、型を1つ足すのを決まりにした（`routines/health-watch.md` 手順3）。
- [x] 見つける: `scripts/health-watch.mjs` が全リポジトリのワークフローを見て、一度も成功していない・定期なのに成功が止まった・失敗にジョブが無い・待ち行列のまま・自動で止められた、を Issue「健全性の見張り」にする。Actions の `health-watch.yml`（毎日2回）と PC の `scripts/health-watch-pc.sh` がお互いを36時間で見張る（`routines/health-watch.md`・この PR）。
- [ ] 見つける: 健全性の見張りを PC の watchdog から6時間ごとに呼ぶ（担当: コーディネーター経由で satou さんの PC の watchdog.ps1 へ1行、期限: 2027-01-09）。（12/28 に延ばした。PC 側は health-watch-pc.sh まで入っていて、watchdog からの呼び出し1行が PC の前に戻るまで未了）

## 再発防止の確かめ方
- `node scripts/health-watch.mjs --self-test`（Lint）。止まった定期・ジョブの無い失敗・待ち行列・重なったキーを入れると落ちる。
- 実リポジトリでの動作確認：`node scripts/health-watch.mjs --gh --repos shared-workflows,ops-backup --full` が、実際に止まっていた Backup・Watch backup を見つけた（2026-12-15）。
