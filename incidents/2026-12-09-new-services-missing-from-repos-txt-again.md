# その日に作った商用アプリ3つが、また repos.txt に無く監督の点検から漏れていた

- 種類: 手順の抜け
- 場所: repos.txt・routines/onboarding.md・共通部品 design-doc.yml
- 気づいた人: 巡回（12/9 の回。routines/repo-patrol.md 手順A(5)）
- 影響: 12/9 に作った非公開の商用アプリ3つ（ai-manga-shi・teigaku-hyoka・yosoku-game）が repos.txt に無く、監督が CI の赤や本番の止まりを見ていなかった。あわせて D1 の控え（Backup）と本番の見張り（Watch）も足りなかった。実害は見つかっていない。

## 起きたこと
- 12/9 の昼、非公開の商用アプリ6つが repos.txt に無い件を直した（incidents/2026-12-09-private-apps-missing-from-repos-txt.md）。
- 同じ日に別々のスレッドが商用アプリを3つ作ったが、どれも repos.txt に足さなかった。
- 夜の巡回が手順A(5) で見つけ、足す PR と Backup・Watch を足す PR を頼んだ。

## 原因
- repos.txt に足すことは onboarding.md 手順3 に書いてあるだけで、作った側が飛ばしても何も止まらなかった。前の件の対策は「巡回があとから見つける」もので、作るときに止める仕組みは無かった。
- 非公開は shared-workflows の GITHUB_TOKEN で一覧を読めないので、shared-workflows の CI からは載せ忘れを比べられない。

## なぜ見つからなかったか
- 新しいリポジトリの CI はそのリポジトリの中だけを見ていて、repos.txt との食い違いを見る検査が無かった。巡回は1日1回なので、作ってから次の巡回まで漏れたままになる。

## 対策
- [x] 直す: repos.txt に3つを `private` で足した。Backup・Watch を足した（ai-manga-shi #17・yosoku-game #20・teigaku-hyoka #26）。
- [x] 防ぐ: 共通部品 `.github/workflows/design-doc.yml` に「repos.txt に載っているか」を足した。呼んだリポジトリが repos.txt に無いと、その PR の Design doc が落ちて足し方を出す（商用アプリ・会社のサイト・共通部品はみな Design doc を呼ぶ。ai-manga-shi は #17 で呼ぶようにした）。
- [x] 見つける: `routines/onboarding.md` の非公開の節に「作った日のうちに足す PR を出す。無いと Design doc が落ちる」を足した。巡回の手順A(5) は残す（Design doc を呼ばないリポジトリ向け）。
