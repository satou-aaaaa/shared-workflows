# 非公開リポジトリの Actions が月の無料枠の半分を9日で使っていた

- 種類: 公開・CI
- 場所: 非公開リポジトリ（roumu-gimu-pack・skill-saiyo・teigaku-flow・teigaku-hyoka・yosoku-game・ai-manga-shi・zairyu-kigen・coedoworks-site・coedo-kit）の .github/workflows
- 気づいた人: satou さん（「プライベートリポジトリで制限があるので実行回数を絞りたい」）・Claude が測って確かめた
- 影響: なし（止まる前に気づいた）。このままだと12月の中ごろに枠（月 $12＝約2,000分）を使い切り、全サービスの Check・Deploy が月末まで止まるところだった。

## 起きたこと
- 2026-12-01〜09 の9日で、非公開リポジトリのジョブが約1,030分（ジョブごとに1分へ切り上げ）。月末の見込みは約3,500分。
- 多いのは Check（PR と main への push の両方で回り、画面の通しテストなどジョブが3つ）、Deploy、Design doc。定期の Check 毎朝・Usage watch と Links の1日4回も、これから毎月300分ほどになる形だった。

## 原因
- 新しいサービスを roumu-gimu-pack の形を写して作っており、その形が「PR と main への push の両方で全部の検査」「毎日の検査」だった。公開リポジトリ（ゲーム）では無料なので問題にならない書き方を、そのまま非公開に持ち込んだ。

## なぜ見つからなかったか
- 使用量を見る仕組みが無かった（CI時間 Issue は公開リポジトリの時間だけを見る）。
- 非公開リポジトリのワークフローの書き方の決まりが無く、テストも無かった。

## 対策
- [x] 直す: 9リポジトリで、Check を main への push で回さない・下書きの PR で回さない・毎日の Check を週1に・Deploy と Staging を説明だけの変更で回さない・coedo-kit の Usage watch を1日2回・Links を1日1回に。
- [x] 防ぐ: coedo-kit `testing/ci-budget.mjs`（各サービスの `test/ci-budget.test.js`）が B1〜B4（push と PR の二重・下書き・定期は月100回まで・説明だけで出さない）を npm test で止める。手順 `routines/ci-budget.md`。
- [x] 見つける: `actions-usage.yml`（公開のこのリポジトリで毎日）が 60% 超え・月末に使い切る見込みで Issue「Actions の無料枠」。鍵 USAGE_TOKEN が入るまでは Actions の画面に「鍵がまだ無い」と出る。
