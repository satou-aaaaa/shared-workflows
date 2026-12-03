# 必須チェックを足したら、carcassonne-research の自動の PR が検査を通してもマージできなくなった

- 種類: 権限・設定
- 場所: carcassonne-research の main の Ruleset・`scripts/merge_via_pr.sh`・`.claude/skills/steward/SKILL.md`
- 気づいた人: 見回り（2026-12-03 08:08 JST）
- 影響: Human games が 2026-12-03 01:50〜05:00 JST に3回落ちた（Issue #362）。人との対局の棋譜 15 局が取り込まれず、別のスレッドが手の PR（#366）で入れ直した。selfplay・AI content の自動の PR も同じ形で止まるところだった。

## 起きたこと
- 2026-12-02 に main の Ruleset へ必須チェック（test・data・actionlint・ui・scan / scan）を足した（steward の手順 #340）。
- Human games の自動の PR（#365）は、`merge_via_pr.sh` が workflow_dispatch で回した検査が全部 ✅ なのに、`gh pr merge` が "the base branch policy prohibits the merge" で断られた。PR の画面では必須チェック5つが「Expected — Waiting for status to be reported」のままだった。
- 11/30 の #311（検査の待ち時間切れ）とは原因がちがう。#311 の直し（待ちと実行を分けて数える）は効いていた。

## 原因
- GitHub Docs「Troubleshooting required status checks」：workflow_dispatch で起きた実行の検査は "do not satisfy a required status check in a branch ruleset"。
- 自動の PR は GITHUB_TOKEN で作るので pull_request の実行が承認待ちになり、`[skip ci]` を付けて検査を workflow_dispatch で回す作り（#69）。必須チェックとは両立しない。
- 必須チェックを足すとき、自動の PR の検査の起こし方を確かめなかった（steward には「CodeQL は自動の PR で回らないので入れない」とあり、workflow_dispatch の検査なら数えられると思い込んでいた）。

## なぜ見つからなかったか
- Ruleset の変更は PR を通らず、CI の検査も無い。テスト（にせものの gh）は Ruleset を見ていなかった。
- 失敗は検査を全部回した最後（マージ）でしか出ず、最初の1回は検査の時間切れに見えた。

## 対策
- [x] 直す: GitHub Actions を Ruleset の例外に足す案は、個人のリポジトリの画面に GitHub Actions が出ず使えなかった。satou さんの案「自動PR用の鍵を作る」で、`merge_via_pr.sh` が Secret `AUTO_PR_TOKEN`（このリポジトリだけ・Contents と Pull requests を読み書きする細かい権限の鍵）で PR を作り、pull_request の検査（必須チェックに数えられる）を待ってからその鍵でマージする（carcassonne-research #367・#369）。必須チェックは外さない。2026-12-03 19:07 JST に satou さんが鍵を入れ、Human games を回し直すと自動の PR #374 が必須チェック全部 ✅ でマージされた。#362 を閉じた。鍵の期限は 2027-12-03（切れると merge_via_pr.sh が PR を作れないで知らせる）。
- [x] 見つける: `merge_via_pr.sh` が検査を回す前に、必須チェックの Ruleset で GitHub Actions が例外かを読み、例外でなければ直し方を出して止める。テスト `test_stops_early_when_required_checks_cannot_be_met`（直す前は落ちることを確かめた）。carcassonne-research #367
- [x] 防ぐ: steward に「自動の PR は鍵 AUTO_PR_TOKEN で作る。GITHUB_TOKEN の PR の workflow_dispatch の検査は必須チェックに数えられない」を書いた。鍵が無い・期限切れのときは `merge_via_pr.sh` が検査の前に止まる・PR を作れないで直し方を出す。
