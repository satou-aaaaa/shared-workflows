# 新作の PR #1 が、手元では通った QA のあと Game QA の日本語の検査で落ちた

- 種類: 手順の抜け
- 場所: `scripts/new-game.mjs`・`routines/game-dev-detail.md`・`scripts/game-ja.mjs`
- 気づいた人: Claude（みんなの意見マップ iken-map #1 の CI、2026-11-30）
- 影響: 遊ぶ人に見える不具合は無い。PR #1 の QA が赤になり、公開が1回分おくれた。

## 起きたこと
- iken-map の `node qa/run.mjs` は手元で全部通ったが、PR の qa（共通の Game QA）が `game-ja.mjs --strict` で落ちた。ヒントの「選び肢ごとに、点を足します。」が辞書に無い言葉（word:nonstd）だった。
- 写し元の yume-kikai の data.js のコメントにも「選び肢」があり、ヒントの文にそのまま使った。

## 原因
- 日本語の検査 `scripts/game-ja.mjs` は shared-workflows の Game QA だけが回し、ゲームの `qa/run.mjs` には入っていない。新作の手順（game-dev.md A 手順6・new-game.mjs の「このあと書くもの」）は `qa/run.mjs` と drift-check・sync-template だけを挙げていた。

## なぜ見つからなかったか
- 手元で回す検査の一覧に game-ja が無かったので、PR を出すまで回らなかった。game-dev-detail.md の A11 に `--dump` を読む話はあったが、手順の本文からは辿りにくかった。

## 対策
- [x] 直す: iken-map #1 でヒントを「答えごとに、点を足します。」にした
- [x] 防ぐ: `routines/game-dev-detail.md` A 手順6と、新作を始めると出る `scripts/new-game.mjs` の「PR #1 の前に」に `node scripts/game-ja.mjs --strict <フォルダ>` を足した（この PR）
- [x] 見つける: PR の Game QA（`.github/workflows/game-qa.yml` の `scripts/game-ja.mjs --strict`）がすでに落とす。新しい検査は足さない
