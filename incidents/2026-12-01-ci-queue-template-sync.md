# ひな形の一斉配布で Actions の同時実行の枠が朝まで埋まり、ほかの PR の CI が30〜40分待った

- 種類: 公開・CI
- 場所: shared-workflows の Template sync と、全ゲームの QA・CodeQL・UI check・Auto merge
- 気づいた人: satou さん（CI の実行時間が長すぎる）
- 影響: 日本時間 12/1 0:27〜0:43 に写しの PR が62本開き、待ちが朝4時ごろまで続いた。kumo-namae #26 では QA の中身3分に対し待ち39分、Auto merge も中央値20〜30分（11/26 の CI time report #618。前週は数秒〜10分）。

## 起きたこと
- Template sync は PR を1本開くごとに10秒しか空けず、16分で62本開いた。PR 1本で4〜5、マージ後の main でさらに4〜5のジョブが動く。
- 無料の同時実行の枠は20ジョブ（GitHub Docs「Actions limits」）。500前後のジョブが並び、新作の PR（kuji-kaigi #1）も同じ列で待った。
- 写しの枝 template-sync は配るたびに同じ枝へ書き直す。CodeQL と UI check には古いコミットの実行を止める concurrency が無く、古い実行も最後まで回った。
- マージ後の main の QA は、PR で通ったのと同じ中身（tree）をもう一度ブラウザで遊んでいた（約3分）。

## 原因
- 一斉配布の速さを、Actions の枠（20ジョブ）と1本あたりのジョブ数から決めていなかった。10秒は「同時に多くの QA を走らせない」つもりの値で、根拠の数が無かった。
- PR の古い実行を止める concurrency を、QA（呼び出し側）と Secret scan（#619）にだけ入れ、ほかの PR の検査に広げていなかった。
- main で検査を回し直す仕組み（CI 失敗の Issue を閉じるため。last-tell #71）が、同じ中身でも全部を回していた。

## なぜ見つからなかったか
- CI time report の中央値は待ちを含むので「遅い」とは出たが、待ちと中身を分けて見る所が週1の手作業（routines/ci-speedup.md 手順3）だけで、配布の夜の山は次の木曜まで見えなかった。
- PR ごとに動く検査に concurrency があるかを機械で見る所が無かった。

## 対策
- [x] 直す: Template sync の PR を開くあいだを90秒にした（`SYNC_GAP_SEC`、この PR）
- [x] 直す: Template sync を main への push で配らず、毎晩1回（2:40）まとめて配る（`.github/workflows/template-sync.yml`、この PR）
- [x] 直す: CI failure issue が、取り消し（cancelled）の知らせでジョブを起こさない。時間切れかどうかは6時間ごとの見回りが調べる（`.github/workflows/ci-failure-issue.yml`、この PR）
- [x] 直す: CodeQL・UI check の共通部品のジョブに、PR の古い実行を止める concurrency を入れた（この PR）
- [x] 直す: ゲームの QA の共通部品が、main で中身（tree）が QA の通った PR の head と同じなら重い段を飛ばす（`.github/workflows/game-qa.yml` の id: same、この PR）
- [x] 防ぐ: `scripts/check-ci-load.mjs` が Lint で、PR に動くひな形の検査の concurrency・配布の間（60秒以上）・main の回し直しの段を見る（この PR）
- [x] 見つける: CI time report に「待ちと中身」の節を足し、待ちの中央値が15分以上なら ⚠ を出す（`scripts/ci-time.mjs`）
- [x] 見つける: 次の CI time report で QA（main）と Auto merge の中央値・待ちが下がったかを見る → 2026-12-05 確かめた。下がっていない（#758 12/3 → #765 12/4：QA の待ちの中央値 29分44秒 → 31分41秒、Auto merge 59分19秒 → 59分36秒。中身はそれぞれ約3分・数秒）。この記録の直しは配布の夜の山（16分で62本）に向けたもので、ふだんの待ちは Auto merge の回数（7日で4548回）が枠20を埋めていることによる。これは別の課題として、試し中の GitHub の自動マージ（`scripts/native-automerge.txt` の5本）を広げるかを CI time report の ⚠（毎週自動で出る）と `routines/ci-speedup.md` の手順3で決める。この記録の対策としては閉じる
