# ひな形の写しへの CodeRabbit の指摘が、新作の PR ごとに溜まり、20本の Issue に半月〜1か月以上残った

- 種類: 手順の抜け
- 場所: `template/` の写し（transfer.js・depth.js・qa/*.mjs・scripts/setup.sh など）と、shared-workflows の Issue #209〜#721
- 気づいた人: satou さんの依頼（open の Issue 20本の整理）
- 影響: 新作ゲームの PR #1 が出るたびに、CodeRabbit がゲームに写されたひな形のファイルへ指摘し、ゲームでは直せない（直さない決まり）ので、同じ指摘が何度も Issue に写された。20本の Issue に数十件が溜まり、直った指摘と直っていない指摘が見分けにくくなっていた。確かめると、半分以上はすでに直っていた（transfer.js の版13〜15・depth.js の版6・setup.sh の版13〜14）

## 起きたこと
- 新作ゲームは `template/` を写して PR #1 を出す。CodeRabbit は PR の差分にあるファイルを全部読むので、写したファイルにも指摘する。
- 決まり（`routines/game-dev.md` A 手順5）で、ゲームの PR では直さず shared-workflows の Issue に写した。指摘のたびに Issue が増え、同じ内容が別のゲーム名で繰り返された（例：QR の余白・MIT の許諾文・古いタブの保存・字間 0.12em の検査・setup.sh の alive）。
- ひな形を直す PR は Issue ごとにまとまらず、どの指摘が直ったかを Issue 側で追えなかった。直っていない指摘（`alive()` の pipefail・古いタブの保存を成功で返す・QR の余白・MIT の許諾文・字間の検査が効いていない・sw.js の追加ファイルの枠）が、直った指摘に混ざって残っていた。

## 原因
- ゲームの PR のレビューが、ゲームでは直せない写しのファイルを読む作りだった（`template/.coderabbit.yaml` の `path_filters` が空）。指摘が「直せる場所」でなく「直せない場所」に出ていた。
- 指摘の写し先（Issue）が、指摘ごとの状態（直った・直さない理由）を持たない書き方（箇条書きの追記）だった。

## なぜ見つからなかったか
- 写しを直さない決まりは手順書にあったが、「そもそも写しをゲームの PR で読ませない」仕組みは無かった。Issue が増えても、増える速さと直る速さの差を数える見回りが無かった。
- 直った指摘を Issue から外す手順が無く、同じ指摘が何度も写された。

## 対策
- [x] 直す: 直っていなかった指摘を、小さな PR に分けて直した（見やすさ v12 #909・引き継ぎ版16 #910・setup.sh 版15 #911・sw.js 版2 #912・共通部品 #913・game-core 版12 #914）。直した Issue は根拠の PR を書いて閉じた。
- [x] 防ぐ: `template/.coderabbit.yaml` の `reviews.path_filters` で、ひな形の写し（transfer.js・transfer-qr.js・depth.js・qa/a11y.mjs・qa/transfer-check.mjs・qa/core-check.mjs・qa/sw-check.mjs・qa/depth-check.mjs・scripts/setup.sh）をゲームの PR のレビューから除いた。写しの指摘は shared-workflows の PR で出る（直せる所に届く）。`auto_pause_after_reviewed_commits: 0` で、修正を重ねた PR も最後まで読まれる。除いた行が消えたら `scripts/check-coderabbit-copies.mjs`（check.sh と Lint）が落とす。
- [x] 防ぐ: 直す前は落ちる検査を、直したものごとに足した（`scripts/check-a11y-spacing.mjs`・`check-sw-extra.mjs`・`check-cleanup-dependabot.mjs`・`check-setup-template.sh` の 22・`check-transfer.mjs`・`check-screens.mjs`）。
- [ ] 見つける: index.html の中の写し（見やすさ・共通部品・保存の部品）はファイルで除けないので、ゲームの PR で指摘が出る。Issue に写すときは「ひな形のどのファイルの何行か」を書き、同じ指摘がすでに Issue にないかを探してから写す手順にする（担当: 新作ゲームを作るスレッド、期限: 2027-01-15）。
