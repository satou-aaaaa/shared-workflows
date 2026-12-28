# 本番へ出す・控え・見張りが GitHub の機械で動かず、12/10 から止まっていた（全サービス）

- 種類: 公開・CI
- 場所: 有料サービス6つ・会社HP・coedo-kit の `.github/workflows/`（deploy・backup・watch・staging・questions・links・usage-watch・security-probe）と、flow・roumu の design-doc.yml
- 気づいた人: satouさんの「小江戸ワークスの問題点を洗い出して」の調べ（Actions の実行履歴を全リポジトリで読んだ）
- 影響: 顧客データ0・受付前なので実害なし。ただし本番・検証サイトへ 12/10 17時以降の変更（flow #50 など）が出ておらず、Backup は flow・roumu・hyoka・yosoku で一度も成功せず、Watch（本番が答えない検知）は 12/10 から失敗続きで、「守りは止めない」の決めに反していた。

## 起きたこと
- 12/10 に Actions の無料枠が尽き、ジョブが「recent account payments have failed or your spending limit」で起動しなくなった。
- 検査（ci.yml）は変数 CI_RUNNER で PC の自前ランナーへ切り替えたが、鍵を使う deploy・backup・watch・staging は意図的に切り替えず（12/10 の決め）、そのまま GitHub の機械で待ち続けて失敗した。skill-saiyo だけ 12/14 に全部を CI_RUNNER 形式で作り直していた。
- flow・roumu の design-doc.yml は 12/14 の incident（with: の重なり）の直しが入らず、毎回「ジョブなし」で赤のまま。

## 原因
- 「無料枠が尽きたときの切り替え」を検査だけに入れ、止まると困る守り（本番へ出す・控え・見張り）を対象から外した。外した理由（鍵を自前ランナーに置かない）は非公開リポジトリのランナーなら当てはまらず、見直されなかった。
- 前の incident の対策「見つける」（全サービスの横展開）は期限（12/21）つきの担当任せで、機械で確かめる仕組みになっていなかった。

- 直したあとに手で起動した Backup・Watch が、PC のランナーに node・npx が入っておらず「command not found（127）」で失敗した。deploy は setup-node の段があるので動いたが、backup・watch には無かった（GitHub の機械には node が最初から入っているため、今まで困らなかった）。

## なぜ見つからなかったか
- 本番の Watch が失敗しても通知の宛先は Issue だけで、その Issue も同じ Actions で作られるため、止まると何も出ない。毎日の改善の回は PR の検査を見ていて、定期実行（Backup・Watch）の失敗は見ていなかった。

## 対策
- [x] 直す: 全非公開 repo の deploy・backup・watch・staging・questions・links・usage-watch を `fromJSON(vars.CI_RUNNER || '"ubuntu-latest"')` にした（各 repo の PR）。flow・roumu の design-doc.yml の with: 重なりも直した。
- [x] 防ぐ: coedo-kit の `testing/shared/workflows.test.js`（キーの重なりと、runs-on に ubuntu-* を直に書くことを `npm test` で落とす。わざとなら行に `# runner-ok: 理由`）を全サービスへ配った（ADR-0018 の共通テスト）。
- [x] 防ぐ: 「run で node・npx・npm を使うのに setup-node が無い」も同じ共通テストで落とす（coedo-kit #65 と各サービスの PR）。backup・watch に setup-node を足した。
- [ ] 見つける: PC ランナーが止まったとき（PC 再起動・WSL 再起動）に気づく仕組み（watchdog への追加）。担当: 手元から satouさんの PC で確認できるスレッド。期限: 2027-01-09（PAT 期限）。（12/28 に延ばした。PC の watchdog.ps1 を直す作業で、PC の前に戻る1月上旬の待ち）

## 再発防止の確かめ方
- 各サービスの `npm test`（test/workflows.test.js）。ubuntu-* を直に書くと落ちる。
