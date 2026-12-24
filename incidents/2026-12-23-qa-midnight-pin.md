# 12/31 23:59:30 に回した QA dates で、約50本のゲームの QA が落ちた（0時をまたぐと検査の「今日」がずれる）

- 種類: 検査の見逃し
- 場所: ゲームの `qa/run.mjs`（`TODAY` を始めに1回だけ覚える作りの約50本。Issue #754 のコメントに全部ある）
- 気づいた人: QA dates（毎晩・次の1月1日の前の晩 23:59:30 から回す）
- 影響: ゲームの動きは正しい。検査だけが落ちる。元日 0:10（0時をまたがない）で chikei-ate・ekisei-yomi・jintai-shikumi・karaburi-minogashi を回すと全部通った。年明けの 0:00 を QA が最後まで見ない日だけ、main の QA が赤になる。

## 起きたこと
- 「復習で一度で正解すると、次は3日後」：検査は始めの日（12/31）から3日後（1/3）を期待したが、ページは答えた時の日（1/1）から数えて1/4を付けた（約35本）。
- 「カレンダー：取りこぼした過去7日」「ホームの続けては、きのうを休んだら —」：始めに覚えた TODAY と、動いているページの今日が1日ずれて、取りこぼした日の一覧が合わなかった（約15本）。
- 「今日の5問は日付から決まる」「上級の記録は hdays に入る」：同じ理由（life-mikata・nemuri-kotsu・wazato-hantei・jintai-shikumi）。

## 原因
- 手順書には「QA の時計は始めに決めた今日の昼に止める」（incidents/2026-12-01-qa-midnight-crossing.md）と書いたが、ひな形から入れる仕組みが無く、既にある約200本の QA は、時計を止めない（または一部の context だけ止める）まま残った。
- ゲームの QA は共通のひな形でなく、1本ずつ写された `qa/run.mjs` なので、手順書だけでは直らなかった。

## なぜ見つからなかったか
- QA dates が回るのは毎晩7分の1で、年末年始の 23:59:30 に当たったのが 12/3 以降の何日かだけだった。0時をまたぐ実行を普段の CI は見ない。
- 手元では QA が30秒ほどで終わるゲームもあり、23:59:30 に始めてもまたがず、通ってしまった（jintai-shikumi は 23:59:53 に始めて初めて落ちた）。

## 対策
- [x] 直す: sync-template が `qa/run.mjs` の時計を TODAY の昼に止める（pinClock：どの context も。pinShift：「今日」を SHIFT 日ずらす QA）。引き継ぎの検査（transfer-check）は止めた時計と Node の時刻をくらべるので、止めない側の browser を渡す。Template sync が毎晩、全ゲームへ PR で配る（QA が緑になった PR だけマージされる）
- [x] 直す: （続き）2本目の14本（Issue #754）も同じ型。`const TODAY = process.env.QA_DATE || …` の形（kimeta-shunkan）にも pinClock を入れ、止めた時計で不具合の帯の検査が落ちた core-check も、止めない側の browser で回す。元日0:10と 23:59:50 開始で kimeta-shunkan・kumo-namae・nenkin-shikumi が全通過
- [x] 直す: （続き2）QA dates が、共通部品を別のリポジトリから読むゲーム（kumo-namae）に core.js を置かず、毎回「QA が動かなかった」になっていた。`.github/workflows/qa-dates.yml` に、game-qa.yml と同じ core.js を置く段を足した
- [x] 直す: （続き3）TODAY の定数が無く、ページの todayKey() で日を見る型（kippu-10・bento-zume）は pinClock が「ひな形どおり」と見て触らず、CI（遅い機械）で0時をまたいで落ちた。`scripts/game-patterns.mjs` の pinClock に、browser を作った直後に始めの今日（PIN_DAY）を決めて止める形を足した。手元の 23:59:50 で両方全通過。`scripts/check-game-patterns.mjs` に検査を足した。
- [x] 直す: （続き4）machi-enshou の写し PR が `rankOn is not defined` で赤だった。pickN の印の中にゲーム自前の pickByRank・rankOn があり、写しで消えたため（QA が守って壊れたまま入らなかった）。machi-enshou 側は自前の関数を印の外へ出した。`scripts/sync-template.mjs` の migrateParts は、印のあいだの自前の宣言が印の外から使われていれば、その部品を替えない。`scripts/check-parts.mjs` に検査を足した。
- [x] 見つける: drift-check に `qa:clock-unpinned`・`qa:shift-unpinned` を足した。配り終えるまで残るゲームが一覧に出る
- [x] 防ぐ: `scripts/check-game-patterns.mjs` に、書きかえの形（止める・触らない・何度かけても同じ）の検査を足した。`routines/game-dev-detail.md` の日付の項に、ひな形から入れること・年またぎを手元で再現する `faketime` の書き方（23:59:50 から）を足した
