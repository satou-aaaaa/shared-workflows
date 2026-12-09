# 非公開の商用アプリ6つが repos.txt に無く、監督の点検から漏れていた

- 種類: 手順の抜け
- 場所: repos.txt・routines/repo-patrol.md 手順A・routines/supervisor.md 手順3
- 気づいた人: 巡回（12/8 22:38 の回）から頼まれた「監督の点検対象に加える」作業で
- 影響: 12/5〜12/8 に作った非公開リポジトリ6つ（商用アプリ4・会社のサイト・作らないと決めたもの）は、監督が CI の赤や本番の止まりを見ていなかった。実害は見つかっていない（どれも main の CI は緑）。

## 起きたこと
- 12/9、スキル採用・定額ワークフローに Backup・Watch を足すときに、監督の点検対象を調べた。監督は repos.txt を読むが、6つとも repos.txt に無かった。
- 巡回のメモリ（repo-patrol）には「既知」として書かれていた。

## 原因
- 巡回の新しい対象の検出（repo-patrol.md 手順A）は、メモリの既知一覧と突き合わせるだけで、repos.txt に足すことは手順に無かった。repos.txt に足すのは onboarding.md の手順で、商用アプリは onboarding を通さず（Chrome や別のスレッドで）作られていた。
- 監督の CI の点検（supervisor.md 手順3）は ci-failure Issue を見るが、非公開の商用アプリは ci-failure の共通部品を入れていない。

## なぜ見つからなかったか
- メモリに「既知」とあったので、巡回は新規として扱わず、監督への知らせ（手順A の3）も出なかった。repos.txt との食い違いを見る検査は無かった（非公開は GITHUB_TOKEN で読めないので CI からは比べられない）。

## 対策
- [x] 直す: repos.txt に6つを `private` で足した。スキル採用・定額ワークフローに Backup・Watch を足した（skill-saiyo #16・teigaku-flow #11）。
- [x] 防ぐ: `routines/repo-patrol.md` 手順A に (5)「list_repos にあって repos.txt に無いものは、メモリで既知でも repos.txt に足す PR を頼む」を足した。
- [x] 見つける: `routines/supervisor.md` に手順 3b「非公開の商用アプリは main の最新の実行と Issue『本番が答えない』を毎回見る」を足した。
