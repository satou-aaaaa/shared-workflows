# carcassonne-research の UI 点検が Google Fonts の一時的な切れだけで落ち、CI失敗の Issue が緑のあとも4時間開いた

- 種類: 検査の見逃し
- 場所: carcassonne-research `scripts/ui_check.mjs`・shared-workflows `.github/workflows/ci-failure-sweep.yml`
- 気づいた人: 見回り（2026-12-02 20:10 JST）
- 影響: carcassonne-research #350「CI失敗: test（main）」（2026-12-02 16:55 JST）。ページは壊れていない。次のコミットから test は緑。直すスレッドが1つ立った。

## 起きたこと
- main の test（54fb599）の ui ジョブで、research/games.html を開いたとき fonts.gstatic.com が ERR_CONNECTION_CLOSED を返し、「読み込み失敗」「コンソールエラー」で ✗ になった。
- 緑に戻ったあと、CI failure sweep が4時間ごとの schedule（05:53・09:53 UTC）を2回とも GitHub に落とされ、shared-workflows への push も8時間無く、Issue が開いたままだった。

## 原因
- UI 点検が、自分のサイトのファイルと外のサーバー（Google Fonts）の読み込み失敗を区別せず、どちらも ✗ にしていた。字は代わりの字で出るので、外のフォントの失敗はページの壊れではない。
- CI failure sweep の控えの schedule が4時間に1回で、落ちると次まで長かった（incidents/2026-12-02-ci-failure-issue-left-open.md の続き）。

## なぜ見つからなかったか
- 外のサーバーが切れたときを再現する手段が無く、点検の決め方を試せなかった。
- schedule が落ちる頻度を、前の件では1日4回のうち半分と見て、4時間に1回で足りると考えた。

## 対策
- [x] 直す: `scripts/ui_check.mjs` が fonts.googleapis.com・fonts.gstatic.com の失敗を ✗ にせず △ に件数を出す（carcassonne-research #352）。見回りを手で起こして #350 を閉じた。
- [x] 見つける: `UI_CHECK_BREAK_FONTS=1` で Google Fonts の切れを再現できる。直す前は ✗、直したあとは ✗ なしを確かめた（carcassonne-research #352）。
- [x] 防ぐ: CI failure sweep の控えの schedule を30分ごとにした（開いた Issue が無ければ API 1回で終わる）。この PR
