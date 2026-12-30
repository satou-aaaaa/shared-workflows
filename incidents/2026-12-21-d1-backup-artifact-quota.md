# D1 の週次の控えが、Actions の保存枠が満杯になった 12/19 から全サービスで失敗していた

- 種類: 検査の見逃し
- 場所: 労務・採用・ワークフロー・評価・さきよみの各 `.github/workflows/backup.yml`
- 気づいた人: AI（12/21 Gmail の「Actions storage 100%」の通知と、Backup の失敗の突き合わせ）
- 影響: 12/15 を最後に D1 の控えが成功していない（Cloudflare の Time Travel の7日分は有効で、本番データは無事）。

## 起きたこと
- 控えは暗号化して Actions の成果物（90日）に置いていた。保存枠（0.5GB/月）が 12/20 に 100% になり、`upload-artifact` が「Artifact storage quota has been hit」で落ち、Backup が毎週赤になった。
- 最初「支払いの失敗」と見立てたが、Gmail の通知では保存枠の上限だった（実際の成果物は数MB）。

## 原因
- 控えの置き先が Actions の成果物だけだった。保存枠は画面の写し（ui-shots）など他の成果物と共有で、控えと関係なく満杯になる。

## なぜ見つからなかったか
- 置き先が1か所で、そこが止まると控え全体が止まる作りだった。見張り（Watch backup）は別の理由（sparse-checkout）で動いておらず、止まりを知らせられなかった。

## 対策
- [x] 防ぐ: 暗号化した控えを PC のランナーの `E:\coedo-backup\d1\<service>\` にも置く（91日で消す）。成果物は `continue-on-error`、どちらにも残せないときだけ赤（roumu #96・skill-saiyo #105・flow #95・hyoka #89・yosoku #75）
- [x] 見つける: 各サービスの `test/backup-workflow.test.js` が、PC への保存・91日の掃除・成果物の失敗で赤にしない・両方失敗で赤・平文を置かない、を見る
- [ ] 見つける: 1回 PC で動かして控えのファイルができたこと、戻し方（docs/infra.md「控えから戻す」）が通ることを確かめる（PC が動いている日に）。担当: AI（ドラえもん）。期限: 2027-01-08（12/30 時点で PC が止まったまま。1/6 ごろ戻る。after-pc-back-2027-01 に載せ済み）
