# 学習ゲームの天秤の書が、ゲーム一覧と全ゲーム共通の部品（感想フォーム・共有）から外れていた

- 種類: 手順の抜け
- 場所: tenbin（天秤の書）・repos.txt・games（学べる無料ゲーム一覧）
- 気づいた人: satou さん
- 影響: 天秤の書が一覧ページ games に出ず、ほかのゲームにある「感想・質問を送る」（共通の Googleフォーム）・フッターの「共有」・不具合の帯・OGP が無かった。遊ぶ人が感想を送る入口は、問題ごとの「まちがいを知らせる」だけだった。

## 起きたこと
- 2026-11-07 リポジトリの一覧を repos.txt にまとめたとき、天秤の書は種類 `app`（project-practices.md の分野「学習アプリ」）で入った。
- 2026-11-21 一覧ページ games は repos.txt の `game` だけを読むので、天秤の書は載らなかった。11/21〜27 の共通部品（感想フォーム・共有・不具合の帯）の配布も `game` だけ（Template sync・sync-template の配り先）に届いた。
- 2026-11-29 satou さんが「天秤の書が一覧に無い・感想を送れない」と気づいた。

## 原因
- repos.txt の種類は「公開のゲーム＝game／それ以外＝app」だが、ゲームかどうかを決める決まりと検査が無く、ゲームを app にしても何も落ちなかった。
- 天秤の書は単体 HTML を build_pwa.mjs で包む作りで、ほかのゲーム（ひな形から作る）とちがうため、ゲームとして扱う形が用意されていなかった。

## なぜ見つからなかったか
- 毎日の Common check は app も見ていて、Issue「共通部品の抜け」に天秤の書の見やすさ・引き継ぎの抜けを出していたが、app の行は「既知」として残され、ゲームの一覧から外れていること（種類のまちがい）には触れなかった。
- 一覧ページ games の検査は「repos.txt の game が全部載るか」だけで、ゲームなのに game でないものは見ていなかった。

## 対策
- [x] 直す: tenbin に game-core を入れ、下に「感想・質問を送る」「共有」、OGP を足した（tenbin #137。build_pwa.mjs は game-core の写しを前の index.html から受け継ぎ、Template sync が写す。check.mjs の 3g とブラウザの検査）。repos.txt を `tenbin game` にし、project-practices.md の「ゲーム」の表へ移した（この PR）。一覧ページは表を読むので自動で載る。
- [x] 防ぐ: `scripts/check-repo-lists.mjs` の 4：project-practices.md で分野が「ゲーム…」「学習…」なのに app のものは、repos.txt に「# ゲーム一覧に載せない：理由」が無いと Lint が落とす（この PR。tenbin を app に戻すと落ちるのを確かめた）。
- [x] 見つける: 天秤の書が自前で持つ見やすさ・記録の引っ越し・学習の記録・# の画面分けは、`scripts/drift-allow.json` に理由つきで許し、それ以外の共通部品の抜けは毎日の Common check が game として出す（この PR）。
