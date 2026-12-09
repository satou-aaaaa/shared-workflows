# ADR の形を厳しくしたら、採用済みの ADR が直せずに PR が止まった

- 種類: 動作
- 場所: scripts/design-doc.mjs（check と pr の書き換えの検査）
- 気づいた人: Claude（coedo-kit PR #9 の Design doc が落ちた）
- 影響: coedo-kit のパスキーの PR が止まり、satou さんにカードで直し方を聞くことになった。同じ日に作った採用済みの ADR が、ほかのリポジトリでも同じように落ちうる。

## 起きたこと
- 12/9 #807 で ADR のひな形に要約・reversibility・confidence・review_by・enforced_by・見直しの記録を足し、check がすべての ADR に求めるようにした。
- その少し前に coedo-kit で採用した ADR-0001・0002 は古い形で、以後どの PR でも check が落ちた。
- 採用した ADR は書き換えない決まりなので、手順どおり新しい ADR で置き換えようとした。ところが、(1) 古い ADR に `superseded_by:` の行を足すと、空いた行が残って「本文を書き換えている」と判定された。(2) 「置き換え」にした古い ADR にも新しい形（要約など）を求め続けた。どちらの道でも通らなかった。

## 原因
- frozenBody が `status`・`superseded_by`・`review_by` の行の中身だけを消し、改行を残していた。もとに無かった行を足すと差が出る。
- 形の検査が、役目を終えた ADR（置き換え・廃止）にも、あとから足した形を求めていた。

## なぜ見つからなかったか
- 自己テストの置き換えは、はじめから `superseded_by:` の行があるひな形で作っていた。古い形の ADR を置き換える場面を試していなかった。

## 対策
- [x] 直す: `scripts/design-doc.mjs` の frozenBody が行ごと（改行も）外すようにした。置き換え・廃止の ADR には、見出しの順と要約などの新しい形を求めない（つながり superseded_by の検査は残す）。
- [x] 防ぐ: `scripts/design-doc.mjs` の自己テスト（`node scripts/design-doc.mjs --self-test`、Lint が回す）に「古い形の ADR を置き換える（行を足すだけは通る・本文も変えると落ちる・新しい形を求めない）」を足した。
- [x] 見つける: `scripts/design-doc.mjs` の pr の検査で、置き換えと一緒に本文を変えると、これまでどおり落ちる（自己テストで確かめる）。

## 続き（同じ日）
- teigaku-hyoka で ADR を1本足す PR を作ったら、触っていない採用済みの ADR-0001〜0003（古い形）が新しい形を求められて落ちた。前の直しは「置き換え・廃止」だけを外していて、採用のまま残る古い ADR を見落としていた。yosoku-game にも同じ形の ADR がある。
- [x] 直す: `scripts/design-doc.mjs` で、`reversibility` の行が無い採用・却下の ADR を古い形として扱い、要約・見直しの記録・reversibility などを求めない（知らせだけ出す）。
- [x] 防ぐ: 古い形を許すのは、比べる元ですでに採用・却下だった ADR だけ。新しく足す・PR で採用にする ADR を古い形で書くと pr の検査が落とす（抜け道にしない）。自己テストに両方を足した。
- [x] 見つける: `routines/dev-flow.md` の手順32 に、古い形の ADR はそのまま置いてよいことを書いた。
