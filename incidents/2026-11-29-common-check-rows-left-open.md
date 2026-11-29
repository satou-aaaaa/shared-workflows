# 毎朝の点検 Issue に、直さないと決めた行と作りかけの行が何日も残り、本当の抜けが埋もれていた

- 種類: 手順の抜け
- 場所: `.github/workflows/common-check.yml`・`scripts/drift-check.mjs`・`scripts/drift-allow.json`・`repos.txt`・`routines/onboarding.md`
- 気づいた人: 監督の見回り（2026-11-29、ラベル「共通の点検」で1日以上開いている Issue #605・#698・#699）
- 影響: 遊ぶ人に見える不具合は無い。Issue「共通部品の抜け」(#605) と「一覧に無い公開リポジトリ」(#698) が閉じず、毎朝同じ行が並ぶので、新しく出た抜けに気づきにくかった。

## 起きたこと
- #698 の3本のうち bosai-handan は、2026-11-07 にローマ字ちがいで作りかけた空のリポジトリ（incidents/2026-11-07-same-game-different-romaji.md）。「一覧に足さない」と決めたが、repos.txt に ignore の行を足さなかったので、毎朝「一覧に無い」と出続けた。
- shike-yomi・shio-yomi は作りかけの新作（「題材:」Issue #609・#623 に `repo:` の行がある）。Create repo が作り始めに公開のリポジトリ（README だけ）を作るので、公開の日の game-dev.md A 手順8 より前に「一覧に無い」と出ていた。
- #605 の akashi-lang は AGENTS.md に「入れるものは無いので scripts/setup.sh も置かない」と決めてあるのに、drift-allow.json に書いていなかった。アプリ4本（kawagoe-bousai・kawagoe-sanpo・tabeta-memo・last-tell）の見やすさ・引き継ぎも、11/23 から「既知」として残っていた。
- 実際に抜けていたのは games（setup.sh・settings.json・setup-check）・isle-routes-research（.coderabbit.yaml・secret-scan・labels）・rekishi-narabe（game-qa）だった。

## 原因
- 「入れない」「足さない」と決めたとき、その決めごとを点検の側（drift-allow.json・repos.txt の ignore）に書く手順が無かった。決めた理由は各リポジトリの AGENTS.md やメモリにだけあり、点検は知らなかった。
- 一覧の点検は「公開しているか」だけを見て、作りかけ（公開の日に足すもの）と足し忘れを見分けなかった。

## なぜ見つからなかったか
- Issue は毎朝書き直されるが、中身がほぼ同じなので「いつものもの」として読み飛ばされた。どの行が直す行で、どの行が直さないと決めた行かが Issue からは分からなかった。

## 対策
- [x] 直す: games #8・isle-routes-research #16・rekishi-narabe #29 で抜けていた共通部品を入れた。akashi-lang とアプリ4本は `scripts/drift-allow.json` に理由を書き、bosai-handan は `repos.txt` に ignore と理由を書いた（この PR）
- [x] 防ぐ: `routines/onboarding.md` 手順2に「入れないと決めた共通部品は、同じ PR で drift-allow.json に理由を書く」を足した（この PR）
- [x] 見つける: `scripts/drift-check.mjs` が、開いている「題材:」Issue に `repo:` のある作りかけを「一覧に無い」に出さない。Issue を閉じても一覧に無ければまた出す（この PR）
