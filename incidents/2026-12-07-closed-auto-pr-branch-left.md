# 閉じた自動の PR のブランチが残り、carcassonne-research の Stale check が落ちた

- 種類: 手順の抜け
- 場所: 共通部品 `.github/workflows/branch-cleanup.yml`・carcassonne-research
- 気づいた人: Stale check（2026-12-07）→ 監督の巡回
- 影響: carcassonne-research #403「CI失敗: Stale check（main）」が立った。残っていたのは中身が別の PR で取り込み済みのブランチ1本だけ。

## 起きたこと
- 2026-12-03、必須チェックで止まった自動の PR #365（棋譜15局）を、#366 で取り込み済みとして閉じた。ブランチ `auto/human-games-20261202-200547` は消さなかった。
- 12/5 の Branch cleanup は「マージされていない」ブランチとして残した。12/7 の Stale check が「自動で作った PR のマージに失敗した残り」として落ちた。

## 原因
- Branch cleanup は、マージされていない作業中のブランチを消さない決まり。PR を閉じた＝要らないと決めた自動のブランチも、同じ扱いで残していた。
- 自動の PR を手で閉じる人や AI が、ブランチも消す手順は無かった。

## なぜ見つからなかったか
- 自動の PR がマージされずに閉じられる場合を、Branch cleanup を作ったときに考えていなかった。Stale check が見つけるまで分からなかった（Stale check は役目どおり動いた）。

## 対策
- [ ] 直す: ブランチを消して Stale check を回し直す（安全の確認で止められたので、次の Branch cleanup（毎週土曜）が下の仕組みで消す）（担当: 監督の巡回、期限: 2026-12-14）。
- [x] 防ぐ: Branch cleanup の `drop_closed`（既定 `^auto/`）：自動のブランチは、その先頭のコミットのまま PR が閉じられていれば、マージなしでも日数を待たずに消す。消したブランチは PR の「Restore branch」で戻せる。この PR
- [x] 見つける: これまでどおり carcassonne-research の `.github/workflows/stale-check.yml`（毎週月曜）が2日より古い auto/ ブランチを見つける。
