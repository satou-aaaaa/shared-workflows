# 12/1 になって、4本のゲームの QA が月の変わり目と今日の問題だけで落ちた

- 種類: 検査の見逃し
- 場所: teate-junban・kotowaza-awase・tenji-yomi・madori-puzzle の `qa/run.mjs`
- 気づいた人: Actions の詰まりへの対応のスレッド（写しの PR を流し直したとき）
- 影響: ゲームの動きは正しい。検査だけが落ち、写しの PR 4本が赤のまま止まった。main の QA も同じく落ちていた。

## 起きたこと
- teate-junban・kotowaza-awase：「きのうをあとから遊ぶ」の検査が、今の月のカレンダーできのう（11/30）を探して見つからなかった。
- tenji-yomi：今日の答え「ス」が、読み上げの名前の決まった字「マス」に含まれ、「答えを名前に出さない」の検査が落ちた。
- madori-puzzle：今日の1軒目でヒントが玄関を置くと、置いた部屋がヒントの1つだけになり、続きからの検査と「全部もどす」が落ちた。

## 原因
- 検査が、書いた日の日付と今日の問題でしか確かめられていなかった。同じ種類は 2026-11-22 にもあった（incidents/2026-11-22-qa-rots-with-date.md）。
- そのときの対策は、手順書の注意と、Game explore が週15本を1〜30日後のどれかの日で回すことだった。月の1日にはたまにしか当たらず、`QA_DATE` の無いゲームはずらせなかった。

## なぜ見つからなかったか
- 時計をずらして QA を回す口が、ゲームごとの `QA_DATE` だけで、全ゲームを月の変わり目で回す仕組みが無かった。

## 対策
- [x] 直す: teate-junban #34・kotowaza-awase #35・tenji-yomi #30・madori-puzzle #41（検査を直した。弱めていない）
- [x] 見つける: `.github/workflows/qa-dates.yml` が毎晩、全ゲームの7分の1を、次の月の1日と次の1月1日の 0:30（日本時間）に時計をずらして main の QA を回し、落ちたら Game explore と同じ Issue「探索で見つけた不具合」に書く。libfaketime でずらすので、ゲームに `QA_DATE` が無くても回る（この PR）
- [x] 防ぐ: ゲームを磨く回（routines/game-dev.md B 手順3）が Issue「探索で見つけた不具合」を先に直す。日付の項の再現のしかたを routines/game-explore.md に足した（この PR）
