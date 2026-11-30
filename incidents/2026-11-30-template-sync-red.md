# ひな形の写し（game-core 版10・setup.sh）で、7本の写しの PR が CI で止まった

- 種類: 公開・CI
- 場所: `template/core/core.js`（game-core 版10）・`template/screens/screens.js`・`scripts/sync-template.mjs`（makeSetup）
- 気づいた人: Claude（巡回が、週次まとめ #715 に並んだ Template sync の赤い PR を見つけた）
- 影響: Template sync の PR「ひな形の共通部品を写す」が、amida-haitatsu #36・denki-kairo #25・hikari-michi #29・kasane-zome #50・sagi-minuki #24・teko-tsuriai #18・tenbin #143 で CI 赤のまま止まった（chizu-kigo #22・irai-kimari #22 は先に閉じていた）。main には入っておらず、遊ぶ人には届いていない。

## 起きたこと
- 2026-11-29、game-core 版10 で Ko-fi のリンクを丸いボタンにし、字の後ろに薄いクリーム色（rgba(243,226,199,.22)）を敷いた。リンクの色が 4.5:1 すれすれのゲーム（denki-kairo 4.38・hikari-michi 4.38・kasane-zome 3.89・teko-tsuriai 4.28）で、QA の見やすさの検査が落ちた。
- core.js・screens.js のコメントに、きっかけのゲームの名前（「しりとり最短」）を書いていた。写し元が同じゲームの QA は「写し元のゲームが残らない」を index.html 全体で探すので、amida-haitatsu・denki-kairo・hikari-michi・sagi-minuki・teko-tsuriai の QA が落ちた。
- tenbin は 11/29（#704）に game になって写す相手に入った。tenbin の scripts/setup.sh は版4の古い写しで npm_dir= の行が無く、makeSetup は「ある npm_dir= を残す」だけだったので、ひな形の既定の qa のまま写した。tenbin の package.json はルートにあり、Setup check が「qa/package.json が無い」で落ちた。

## 原因
- 共通部品が、ゲームの色で測る字の後ろに色を足した。字の色はゲームのものなので、地を変えるとゲームごとのコントラストが変わる。
- 写す部品のコメントにゲームの名前を書かない、という決まりが無かった（check-core は「必ず」「🎫」など別の言葉だけを見ていた）。
- makeSetup が、npm_dir= の無い写しや、npm_dir に package.json が無い場合を考えていなかった。

## なぜ見つからなかったか
- Ko-fi の形は、写す前に試したゲームのリンクの色では 4.5:1 を超えていた。色を敷いたときのコントラストは、ゲームの色で QA を回すまで分からない。
- 写しの赤い PR は週次まとめにしか出ず、2日たってから巡回が拾った。

## 対策
- [x] 直す: Ko-fi のボタンの字の後ろに色を敷くのをやめ、枠とカップだけにした（game-core 版11。この PR）。denki-kairo で node qa/run.mjs が 151 項目通った
- [x] 直す: core.js・screens.js のコメントからゲームの名前を外した（game-core 版11。この PR）
- [x] 直す: makeSetup が npm_dir= の無い写しは `(cd X && npm ci` か package.json のある所（qa か .）から決め、npm_dir に package.json が無ければ写さない（`scripts/sync-template.mjs`。この PR）。tenbin で scripts/setup.sh が通った
- [x] 防ぐ: `scripts/check-core.mjs` が、写す部品に「しりとり・kotoba・github.io/」などゲームの QA が探す名前が無いか、KOFI_CSS が字のある要素の後ろに色を敷いていないかを見る（この PR）
- [x] 防ぐ: `scripts/check-setup-template.sh` の 21 が、makeSetup の npm_dir の決め方（古い写し・package.json が無いとき）を確かめる（この PR）
