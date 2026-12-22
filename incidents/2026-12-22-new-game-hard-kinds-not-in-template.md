# 同じ「上級の前日重複」が約30本すべてで見逃され、新作も同じ形で始まっていた

- 種類: 検査の見逃し
- 場所: 学習ゲームの `data.js` の `hardTags`（新作の作り方 `scripts/new-game.mjs` の一覧・`routines/game-fun.md`）
- 気づいた人: 12/22 の見直し（各ゲームの担当が1本ずつ `game-fun.mjs` の △ を直した 12/22 の PR 群）
- 影響: 上級の 22〜63% が前の日の上級と同じ種類。新作も同じ形で作られ、公開後に1本ずつ直す PR が要った。

## 起きたこと
- 公開済みの約30本が、上級を「むずかしい種類からでたらめに3つ」選ぶ同じ形だった。日ごとの問題の選び方は各ゲームの `data.js` の中だけにあり、ひな形（`template/`）は上級の選び方を持っていなかった。
- 上級を直した 19 本（dema-tashikame・fuyo-ikura・gensen-ikura・haigusha-ikura・hitorioya-ikura・inshi-ikura・iryohi-ikura・jishin-ikura・kenko-minuki・kokoku-minuki・kuruma-kigen・kyuyo-meisai・login-mamori・menkyo-nenrei・nenkin-shikumi・rekishi-narabe・shotokuzei-ikura・youto-chiiki・zeikin-nanizei）は、前の2日の種類を避ける直しを各自の `data.js` に約20行ずつ書いた（同じ約20行の写しが 19 本）。種類が 6 つ以下のゲーム（kenko-minuki・kuruma-kigen）は避けても 16〜17% までしか下がらなかった。

## 原因
- 上級の選び方がひな形（`template/`）に無く、ゲームごとの `data.js` に1行ずつ書かれていたので、同じ弱点を持つゲームが増えるたびに直す先が増えた。新作の手順（`scripts/new-game.mjs`）にも、上級の選び方・公開前に `game-fun.mjs` を回すことが書かれていなかった。

## なぜ見つからなかったか
- `game-fun.mjs` の △ は出ていたが、△ が毎ゲーム「直す候補の1つ」で、同じ△が約30本で並んでいる（共通の原因）ことは、ゲームごとに別の担当が見るので誰も束ねて見なかった。
- 新作の作り方（`new-game.mjs` の「このあと書くもの」）に上級の選び方も `game-fun.mjs` を回す手順も無く、新作は公開時点で △ のままだった。
- 既に 12/22 の incident（2026-12-22-hard-kinds-repeat.md）で `hardPick` 部品を足したが、それは公開済みのゲームを直す側で、新作が最初から使う入口は無かった。

## 対策
- [x] 直す: 上級を直した 19 本は 12/22 に各ゲームの PR で直した。直した全 22 本を `fun-review.md` に足した（この PR）
- [x] 防ぐ: `scripts/new-game.mjs` の「このあと書くもの」に、上級は種類を 6 つ以上にして `hardPick`（`template/parts/data/hardPick.js`）で選ぶこと・PR #1 の前に `game-fun.mjs` を回して △ を直すことを足した（`scripts/new-game.mjs` の TODO）
- [x] 防ぐ: `routines/game-fun.md` の「直すもの」に、上級の種類が 6 つ以下のとき（選び方では直らない）と、`make()` が無く長さで当たるとき（gamen-no-wana・sagi-minuki）の行を足した
- [x] 見つける: `scripts/game-play.mjs` に `mid`（数の選び肢で大きさの真ん中を選ぶ）を足し、game-fun の「大きさの真ん中」の △ を実際の画面でも確かめられる（`scripts/game-play.mjs`）
- [ ] 防ぐ: 同じ約20行を写している既存ゲームを `hardPick` へ寄せる配布は、`hard-rotate.mjs` の PR（#945）が入ってから、ゲームごとの PR で行う。過去の日の問題は変えず日付で切り替える（担当: 毎週のゲームのおもしろさの見直し、期限: 2027-01-12）
