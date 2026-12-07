# 閉じた自動の PR のブランチが残り、carcassonne-research の Stale check が落ちた

- 種類: 手順の抜け
- 場所: 共通部品 `.github/workflows/branch-cleanup.yml`・carcassonne-research
- 気づいた人: Stale check（2026-12-07）→ 監督の巡回
- 影響: carcassonne-research #403「CI失敗: Stale check（main）」が立った。残っていたのは中身が別の PR で取り込み済みのブランチ1本だけ。

## 起きたこと
- 2026-12-03、必須チェックで止まった自動の PR #365（棋譜15局）を、#366 で取り込み済みとして閉じた。ブランチ `auto/human-games-20261202-200547` は消さなかった。
- 12/5 の Branch cleanup は「マージされていない」ブランチとして残した。12/7 の Stale check が「自動で作った PR のマージに失敗した残り」として落ちた。
- 12/7 21:43 JST、片付けのため Branch cleanup を手で起こすと、main と共通の祖先が無いブランチ `mass-extra-pc1`（手元の学習の結果、11/30）で compare が 404 を返し、ジョブごと落ちた。この日に7日を超えたので、次の土曜の定期の回も同じく落ちるところだった。

## 原因
- Branch cleanup は、マージされていない作業中のブランチを消さない決まり。PR を閉じた＝要らないと決めた自動のブランチも、同じ扱いで残していた。
- 自動の PR を手で閉じる人や AI が、ブランチも消す手順は無かった。
- 片付けて Stale check が緑になっても、見回り（ci-failure-issue.yml）は `gh run list --status completed` の一覧を見ていて、GitHub の status で絞った一覧に緑の実行が30分以上載らず、古い失敗を最新と見て #403 を開いたままにした（絞らない一覧には載っていた）。
- Branch cleanup は compare の失敗を受けておらず、共通の祖先が無いブランチ1本でジョブ全体が止まった。

## なぜ見つからなかったか
- 自動の PR がマージされずに閉じられる場合を、Branch cleanup を作ったときに考えていなかった。Stale check が見つけるまで分からなかった（Stale check は役目どおり動いた）。

## 対策
- [x] 直す: satou さんの了承（12/7）で、#782 のマージ後に Branch cleanup を dry_run なしで起こして消し、Stale check を回し直して緑（2026-12-07。API からの削除はプロキシで止められる）。
- [x] 防ぐ: Branch cleanup の `drop_closed`（既定 `^auto/`）：自動のブランチは、その先頭のコミットのまま PR が閉じられていれば、マージなしでも日数を待たずに消す。消したブランチは PR の「Restore branch」で戻せる。この PR
- [x] 防ぐ: compare が失敗した（共通の祖先が無い）ブランチは消さずに残し、ほかのブランチの片付けを続ける。この PR
- [x] 防ぐ: 見回りは status で絞らない一覧から、終わった実行を jq で選ぶ（`.github/workflows/ci-failure-issue.yml`）。この PR
- [x] 見つける: これまでどおり carcassonne-research の `.github/workflows/stale-check.yml`（毎週月曜）が2日より古い auto/ ブランチを見つける。
