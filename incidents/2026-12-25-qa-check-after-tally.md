# ゲームの QA で、失敗の集計より後ろに置いた検査が、❌ でも「すべて通過」・終了コード0になっていた

- 種類: 検査の見逃し
- 場所: ゲームの `qa/run.mjs`（kaireki-yomi・doko-oitsuku・futan-wariai・jiko-kihon・life-mikata・menzei-ikura の6本）
- 気づいた人: AI（kaireki-yomi#6 を調べていて。のち全ゲーム約250本を機械で調べた）
- 影響: 集計の行（`const ng = results.filter(...)`）より後ろにある検査は、落ちても ❌ の数に入らず、レポートは「すべて通過」・終了コード0になる。CI の QA が緑のまま、その検査が一度も効いていなかった。

## 起きたこと
- kaireki-yomi#6 で、集計のあとに足した検査が ❌ なのに QA が通っていることが分かり、#8 で集計を後ろへ移して直した。
- 同じ作りの全ゲームの `qa/run.mjs` を機械で調べると、ほかに5本（doko-oitsuku・futan-wariai・jiko-kihon・life-mikata・menzei-ikura）で、集計の後ろに「数の選び肢で正解が真ん中にばかり来ない」などの検査があった。いずれも game-fun の指摘を受けて足した検査で、集計の直後に追記されていた。

## 原因
- ひな形の `qa/run.mjs` は、検査の終わりに集計・レポート・`process.exit` を置く。検査を足す人（AI）は、集計の行の直後（レポートの手前）に書き足しやすく、集計が検査より前に来る形になった。
- 検査が落ちない限り見た目は同じ（✅ のまま）なので、足した直後に気づく手がかりが無い。

## なぜ見つからなかったか
- 「検査が正しく落ちること」を確かめる決まりも検査も無かった。足した検査は今は通るので、CI は緑で、レビューも差分の検査の中身だけを見た。
- drift-check に QA の書き方を見る項目は多いが、集計と検査の前後は見ていなかった。

## 対策
- [x] 直す: 5本の `qa/run.mjs` で集計を検査のあと（レポートを作る行の直前）へ移した（doko-oitsuku#11・futan-wariai#18・jiko-kihon#27・life-mikata#16・menzei-ikura#26。kaireki-yomi は #8）。
- [x] 防ぐ: `scripts/game-patterns.mjs` の `tallyBeforeChecks` を、`scripts/drift-check.mjs`（`qa:tally-before-checks`）に載せ、`scripts/check-game-patterns.mjs` の試験を Lint で回す。集計の後ろに検査がある `qa/run.mjs` は、週次まとめの「ひな形からのずれ」に出る（この PR）。
- [x] 見つける: 全ゲームの `qa/run.mjs` を一度機械で調べ、上の6本のほかに無いことを確かめた（この PR）。
