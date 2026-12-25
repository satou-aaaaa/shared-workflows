# ゲームを作る・磨く（詳しい本文）

[game-dev.md](game-dev.md) から移した本文（2026-11-14、毎日の新作回と水曜の磨く回が毎回読む量を減らしてトークンを節約するため。routines/token-check.md「手順書が 15KB を超えた」）。見出しは game-dev.md の索引と同じ。その作業をするときは該当の見出しだけ読む（`grep -n '^##' routines/game-dev-detail.md` で見出しを見てから `sed -n` で）。

## 考え方（研究の要点・勉強になるゲームの要点・1問を深くする）

### 研究の要点（ゲーミフィケーションの論文。satou さん 2026-11-05「論文も広く参照して」）

| # | 分かっていること | このゲームたちでの決まり | 出典 |
| --- | --- | --- | --- |
| 1 | ゲームの要素を足すと、学び・やる気・行動にそれぞれ小〜中くらいの良い効果がある。物語（フィクション）や、ほかの人との関わりがあると行動への効果が安定する | 世界観を一言でそえる（例：切符・お弁当・乗車記録）。要素は飾りでなく遊びの意味と結びつける | [Sailer & Homner 2020（メタ分析）](https://doi.org/10.1007/s10648-019-09498-w) |
| 2 | 効果は「どんな場面・どんな人か」で大きく変わる。足せば効くわけではない | 1回に1つずつ足し、何を良くしたいのかを PR に書く | [Hamari, Koivisto & Sarsa 2014（文献レビュー）](https://research.aalto.fi/fi/publications/does-gamification-work-a-literature-review-of-empirical-studies-o/)・[Koivisto & Hamari 2019](https://doi.org/10.1016/j.ijinfomgt.2018.10.013) |
| 3 | 物めずらしさの効果は時間とともに薄れる | 同じ実績を増やすより、週ごとに変わる目当て（今週のお題など）や新しい種類の問題で変化を出す | [Koivisto & Hamari 2019](https://doi.org/10.1016/j.ijinfomgt.2018.10.013) |
| 4 | ゲームの楽しさは「できた感（有能感）」「自分で選べる感（自律性）」「人とのつながり」で説明できる | 正解・まちがいのたびに理由が分かる知らせを出す。モード（今日・上級・練習）は自分で選べ、強制しない | [Ryan, Rigby & Przybylski 2006](https://doi.org/10.1007/s11031-006-9051-8) |
| 5 | 先に約束した「ごほうび」はやる気を下げることがある。ほめ言葉や「どれだけできたか」の知らせは下げない | 実績・★は「できたことの知らせ」として出す。Ko-fi やお金を、遊んだごほうびに結びつけない | [Deci, Koestner & Ryan 1999（メタ分析）](https://doi.org/10.1037/0033-2909.125.6.627) |
| 6 | 点数・レベル・ランキングは「量」を増やすが、内側からのやる気は増やさない | 点・回数だけの実績を増やさない。腕前（ヒントなし・一発）と集めることを混ぜる | [Mekler ほか 2017](https://doi.org/10.1016/j.chb.2015.08.048) |
| 7 | バッジ（実績）は、条件が見えると行動を増やす | まだの実績は条件と「いま/目標」を出す | [Hamari 2017（フィールド実験）](https://doi.org/10.1016/j.chb.2015.03.036) |
| 8 | 他人と比べるランキング・バッジを授業に入れたら、やる気・満足・成績が下がった | 全国ランキングは置かない。比べるのは自分のベストと、遊ぶ人が自分で選んだ挑戦状だけ | [Hanus & Fox 2015](https://doi.org/10.1016/j.compedu.2014.08.019) |
| 9 | ランキングは「目標」として働き、むずかしくても届く目標がいちばん効く | 目安（★3・メダル・最短の数）は「がんばれば届く」所に置く | [Landers, Bauer & Callan 2017](https://doi.org/10.1016/j.chb.2015.08.008) |
| 10 | 連続（ストリーク）はやる気を上げるが、途切れると、そのあと続ける人が大きく減る | 連続より合計の日数を主にする。途切れても責めず、取りこぼした日をあとから遊べるようにし、戻った人を迎える言葉を出す | [Silverman & Barasch 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions) |
| 11 | 最初から少し進んだ状態で始まると、最後までやりとげる人が増える（与えられた進み） | はじめての1回で取れる実績を置き、進み具合のバーは0からでなく「もう1つ進んだ」所から見せる | [Nunes & Drèze 2006](https://doi.org/10.1086/500480) |
| 12 | ゴールに近いほど人はがんばる（ゴール勾配） | 結果の画面で「あと少しの実績」を1つだけ見せる（「あと1日で○○」） | [Kivetz, Urminsky & Zheng 2006](https://doi.org/10.1509/jmkr.43.1.39) |
| 13 | 実績は「腕前」「集める」「続ける」などを混ぜ、運だけ・回数だけのものは避ける | 実績は10〜14個で種類を混ぜる | [Hamari & Eranti 2011（DiGRA）](https://dl.digra.org/index.php/dl/article/view/545) |

### 勉強になるゲームの要点（教育ゲームの論文。satou さん 2026-11-05「勉強になるようなゲームをたくさん」）

| # | 分かっていること | このゲームたちでの決まり | 出典 |
| --- | --- | --- | --- |
| 14 | 学ぶ中身そのものを遊びの仕組みにしたゲーム（内側に組みこむ）は、クイズにゲームの飾りをかぶせたものより7倍以上長く遊ばれ、ふり返りと合わせると成績も上がった | 知識を使わないと進めない仕組みにする（例：原子の手の数で分子を組む）。正解ごとのごほうび画面で知識と遊びを切りはなさない | [Habgood 2015（Habgood & Ainsworth 2011 のまとめ）](https://core.ac.uk/download/42540939.pdf) |
| 15 | ゲームで学ぶと、ふつうの授業より学びと記憶が少し良い。ただしやる気が上がるとは限らず、1回より何回も遊ぶほうが効く | 1日1回・毎日戻る形にする。1回で全部を教えない | [Wouters ほか 2013（メタ分析）](https://karlkapp.com/?p=4333)・[Clark ほか 2014（SRI のまとめ）](https://www.sri.com/wp-content/uploads/2021/12/digital-games-design-and-learning-brief.pdf) |
| 16 | 効くかどうかはゲームという形でなく作り方で決まる。手助け（足場）を厚くしたもの・図のように簡単な見た目が効き、1人で他人と競うだけのものはいちばん効かなかった | ヒントは段階で出す。図・記号は簡単に。全国ランキングは置かない（8と同じ） | [Clark ほか 2014](https://www.sri.com/wp-content/uploads/2021/12/digital-games-design-and-learning-brief.pdf) |
| 17 | 思い出して答える練習（小テスト）は、読み直すより記憶に残る | 答えを選ぶ・入力する形にし、答えたあとすぐに「なぜ」を一言出す | [Adesope, Trevisan & Sundararajan 2017（メタ分析）](https://journals.sagepub.com/doi/10.3102/0034654316689306) |
| 18 | 間をあけてくり返すと長く覚えている。覚えておきたい期間が長いほど、間を長くするのがよい | まちがえた問題を数日後にもう一度出す（復習）。帳・図鑑から見直せるようにする | [Cepeda ほか 2006（メタ分析）](https://pubmed.ncbi.nlm.nih.gov/16719566/) |
| 19 | 学ぶ人が好むのは、できたことの知らせ・認めてもらうこと・目標。いやがるのは、役に立たない要素と、不安・ねたみを生む要素 | 結果の画面で「覚えたこと」を見せる。他人との比べっこで不安にさせない | [Bai, Hew & Huang 2020（メタ分析。要約ページ）](https://www.gbl.uzh.ch/quartz/references/Bai-et-al.-(2020)) |

- 中身（事実・数値・用語）は一次資料（公的機関・教科書・辞典のデータ）で確かめ、遊び方と README に出どころを書く。事前の知識なしで遊べるよう、はじめの1問で仕組みが分かるようにする。

- 1日1回のゲームは「1回で終わり」になりやすい（[PeerPush](https://peerpush.com/blog/how-we-fixed-a-one-and-done-problem-on-a-daily-puzzle-game)・[GameGrin](https://www.gamegrin.com/articles/do-streaks-and-leaderboards-still-work)）。上の 3・10・12 で手当てする。

### 1問を深くする（ゲームデザインの要点。satou さん 2026-11-11「各ゲームがシンプルすぎる。もう少し複雑にしたほうが面白いかも」）

外側のやりこみ（実績・カレンダー・とことん）はそろったので、1問の中の判断を増やす。「見る → 1つ押す → 正誤」で終わる1問は、選ぶ理由が「知っている・知らない」の1つだけで浅い。文字は増やさず、どれも1タップで答えられる形にする。

| # | 分かっていること | このゲームたちでの決まり | 出典 |
| --- | --- | --- | --- |
| 20 | ゲームは意味のある選択の連なり。選ぶ理由が1つしかない選択は浅い | 1問に2つ目の判断（自信・なぜ・別の解き方）を置く | [Sid Meier, GDC 2012](https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions) |
| 21 | 楽しさは型を覚えること。覚えきると飽きる | 同じ型を5回続けず、決まった所で「ひねり」（例外・2つの決まりが重なる）を出す | [Koster『A Theory of Fun』](https://www.raphkoster.com/wp-content/uploads/2026/07/Theory-of-Fun-10-Years-Later.pdf) |
| 22 | 面は「出会う → 慣れる → ひねる → まとめる」の起承転結で作る | 今日の5問は、やさしい → ふつう → ひねり → まとめの順。並びを変えるときは区切りの日から先だけ（F7） | [任天堂の4段の面づくり（林田宏一）](https://www.nintendolife.com/news/2015/03/video_nintendos_four_step_stage_design_is_why_you_love_super_mario_games_so_much) |
| 23 | 答えに自信の度合いをつけると、当てずっぽうが減り、自分の分かり方をふり返る | 答える前に「🎯 自信あり？」を押せる（`depth.js`）。失うものは無く、★も変えない | [Gardner-Medwin（UCL）確信度採点](https://www.ucl.ac.uk/lapt/REAP_CBM.htm) |
| 24 | 自信があってまちがえた答えほど、直したあと覚えている | 自信ありでまちがえた問題は、理由を出して必ず復習に入れる | [Butterfield & Metcalfe 2001 ほか](https://pmc.ncbi.nlm.nih.gov/articles/PMC4084803) |
| 25 | 種類をまぜて解くほうが、まとめて解くよりあとで解ける | 復習・とことんは種類をまぜる（`depth.js` の `due()` は同じ種類を続けない） | [Rohrer & Taylor 2007](https://digitalcommons.usf.edu/psy_facpub/1767/) |
| 26 | 思い出す・まぜる・間をあけるといった「少し苦労する学び方」が長く残る | 復習は1日後 → 3日後 → 7日後（研究18 を `depth.js` で入れる） | [Bjork & Bjork](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/RBjork_inpress.pdf) |
| 27 | 新しい技は前の技の上に積む（スキルの粒） | 2段目の判断は、1段目に正解した人だけが挑む | [Daniel Cook『The Chemistry of Game Design』](https://www.gamedeveloper.com/pc/feature-the-chemistry-of-game-design-) |

| 部品 | どのゲームに | 中身 |
| --- | --- | --- |
| 自信をかける（共通） | 答えを選ぶゲーム全部 | `template/depth.js` を写し、問題の画面に `Depth.sureHtml()`・`Depth.bindSure(鍵, 回の印)`（回の印は `cur.id + "|" + cur.i`。別のタブ・開き直しで2回数えない）、最初に答えたとき `Depth.judge(正解か)`。結果の画面に「たしかの当たり N/M」。1回分は `Depth.runStart()`・`Depth.runStats()`。judge の前に、保存済みの回が今の問題のままか（`same()`）を見て、ちがえば読み直す（先に数えると、読み直しになる回でも自信を数える）。鍵から問題を作るときは、作った問題の鍵が元の文字と同じときだけ受ける（`00|0|1` を通さない。recycle-mark #7） |
| 復習（共通） | 全部 | 問題が終わったら `Depth.mark(鍵, まちがい＋ヒント, 名前)`。まちがえた・ヒントを使ったその時にも `Depth.mark(鍵, 1, 名前)`（途中保存 `keep` で、同じ問題か（`same`）を確かめたあとの `early()`。とことんで降りる・閉じると、解き終えた時の mark が呼ばれない。drift-check `depth:early`・`depth:early-same`）。ホームに「復習 N問」（`Depth.count()` が1以上のとき）。途中の復習（`runs.r`）があれば、日の来た数が0でも「復習の続きから」を先に出す（復習の途中でまちがえると日が明日へずれる。`depth:resume`）。2段目があるなら、`keep` が別のタブの2段目を合わせたとき `askWhy()` で画面も2段目にする（`depth:step-sync`）。復習は今日の記録・連続・Ko-fi に数えない。鍵だけで同じ問題を作り直せること。起動時に `Depth.setValid(鍵 → 作り直せるか)` を呼ぶ（引き継ぎで入った鍵・消えた種類の鍵を数えない。2026-11-11 CodeRabbit） |
| 2段の判断（ゲームごと） | 見抜く系（広告・グラフ・健康情報・デマ・出しすぎ・悪質商法など） | 「どこ？」に正解したら「なぜ？（種類を3つから）」。2段目のまちがいも★に数える。中身は一次資料の分け方（優良誤認・有利誤認など）にする（研究14）。2段目のヒントで消すのは「正解でなく、まだまちがえていない（`cur.w2` に無い）分け方」の最初の1つ。残りが無ければヒントを押せなくする。QA は「まちがえてからヒント → 押せるのは正解だけ」を見る（drift-check `depth:hint2`、`incidents/2026-11-11-depth-hint2-no-cut.md`） |
| 2段目の答えを場面に入れない | 2段目（GROUPS・gwhy）があるゲーム | 1段目の場面の文に、2段目の答えの言葉（と言い換え）を入れない。条文の要件は別の言い方で場面に残す。QA に検査名「場面の文に、2段目の答え…が入っていない」の検査を足す（見本：keihanzai-dore の qa/run.mjs。drift-check の `qa:stage2-leak` が見る。incidents/2026-12-25-game-stage2-answer-in-scene.md） |
| ひねりの1問（ゲームごと） | 選ぶ学習系（お金・防災・手当て・税率など） | 今日の5問の4問目を「例外・2つの決まりが重なる」問題に。区切りの日から先だけ |
| 挑戦条件（ゲームごと） | パズル系（きっぷで10・バーガー・お弁当・路線など） | 解けたあと、任意で「別の式で」「÷を使わずに」などにもう一度挑める。取れたら印。遊べる量は縛らない |

- `depth.js` の記録は別のキー（`<ゲーム>-depth`）。引き継ぎの `data-keys` に足し、`sw.js` の `SHELL` に `depth.js` を足す。`qa/run.mjs` から `checkDepth`（`template/qa/depth-check.mjs`）を呼び、画面の検査（自信のボタンが44px・押すと ✓ が出る・まちがえた問題が次の日に「復習」に出る）も足す。
- まず3本（広告みぬき・お金のきほん・きっぷで10）で試し、遊んで問題が無ければ残りへ2本ずつ配る（2026-11-11 satou さんがカードで選んだ）。
- 新作は標準で入れる：`node scripts/new-game.mjs` が `depth.js`・`qa/depth-check.mjs` も写し、「このあと書くもの」に深さのつなぎが出る。`depth.js` を写したのにつないでいない所（読み込み・引き継ぎのキー・`setValid`・自信・復習・`SHELL`・`checkDepth`）は drift-check の `depth:*` が出す（見分けは `scripts/game-patterns.mjs` の `depthGaps`、検査は `check-game-patterns.mjs`）。答えを選ばないパズルは自信を置かず、`drift-allow.json` に `depth:sure` と理由を書く。見本は健康情報みぬき（2段：なぜあやしい？）・グラフのウソ見抜き（2段：どんな手口？）。

## 共通の形（どのゲームもこれにそろえる）

| 部品 | 中身 | 見本 |
| --- | --- | --- |
| 今日のお題 | 日本時間の日付の種から作り、だれでも同じ。1日1回・途中で閉じても続きから | kippu-10 |
| 上級・練習 | 上級は今日のお題と重ねない。練習は記録を増やさない | kasane-zome |
| 帳・図鑑 | 遊んだお題が集まる | kippu-10 の切符帳 |
| 実績 | 10〜14個。記録から毎回数え、まだのものは「いま/目標」を出す | seiza-tsunagi #4・batsu-doko の `ACH` |
| カレンダー | 遊んだ日に★の印。連続日数は1以上のときだけ | seiza-tsunagi #4 |
| 取りこぼした日 | 過去7日のお題をあとから。連続・今日の記録・Ko-fi に数えない | wagamama-burger #5・seiza-tsunagi #4 |
| 感想 | Issue フォームへのただのリンク | [game-feedback.md](game-feedback.md) |
| 深さ | 自信をかける・復習（`template/depth.js`）と、ゲームごとの2つ目の判断（2段・ひねり・挑戦条件）。上の「1問を深くする」。新作は標準で入れる（drift-check の `depth:*`） | 広告みぬき・健康情報みぬき・グラフのウソ見抜き（2026-11-11 から） |
| PWA・OGP | `sw.js`・`manifest.webmanifest`・アイコン・`og.png`（答えを入れない）。`sw.js` は `template/sw.js` を写し、ゲームで書くのは `// game:begin`〜`// game:end` の間（`CACHE`・`SHELL`）だけ。ほかを直すときはひな形を直し、shared-workflows のルートで `node scripts/sync-template.mjs ../<ゲームのフォルダ>` を回して写す（transfer.js・qa/*.mjs・見やすさの設定・setup.sh も同じ道具で写る。drift-check の `sw:template` が見る。`incidents/2026-11-07-template-copies-drift.md`）。`sw.js` の install は `c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))` で取り直す（普通に取ると、GitHub Pages が10分ほど保存させる古い画面が新しい版に入る。drift-check の `sw:reload` が見る）。`template/qa/sw-check.mjs` を `qa/` に写し、`qa/run.mjs` から `checkSwStall(sw.jsの中身)` を呼ぶ（本文の途中で通信が止まっても4秒で保存したものを返すか。ok の返事は本文を読み終えてから返し、返したら60秒の見張りも止める。drift-check の `sw:stall`・`sw:deadline` が見る。`incidents/2026-11-07-sw-body-stall.md`）。`sw.js` の取り方・保存の仕方を変えたら `CACHE` の版も上げる（名前が同じだと、古い worker が `?付き` の URL で保存した画面が残り、オフラインで `ignoreSearch` により返る。2026-11-06 CodeRabbit） | どのゲームも |
| 見やすさ | 見やすさの設定（`template/a11y/a11y.html`）と検査（`template/qa/a11y.mjs`）。下の「だれでも遊べるように」 | kippu-10 |
| 引き継ぎ | 記録を別の端末へ移す「引き継ぎコード」と QR（`template/transfer.js`）と検査（`template/qa/transfer-check.mjs`）。下の「引き継ぎコード」 | kippu-10 |
| 遊び方 | はじめて開いたときは出さない（練習の1問と吹き出し。下の「共通部品 game-core」。ひな形の形なら `node scripts/sync-template.mjs` の migrateFirstPlay が足し、drift `first:howto` と探索が残りを知らせる）。フッターの「遊び方」で開く `<dialog>` は、「見た」の記録（`tut`）は「わかった」を押したらすぐ残し、dialog の `cancel`（Esc を押したその場で届く）と `close` イベントでも、まだ残していなければ残す（ボタンの中だけだと Esc や戻る操作で閉じた人に毎回出る。`close` だけだと知らせが少し遅れて届き、押した直後・Esc の直後に読み直すとまた出る。2026-11-07 `incidents/2026-11-07-howto-esc-not-saved.md`）。QA は「わかった」を押したその場で記録が残るか、Esc で閉じてすぐ読み直しても（10回）出ないかを見る。dialog で記録を残すものはどれも同じ | kippu-10 |
| 画面の分け方 | 新しいゲームは、ホーム（題・今日の〇〇・入口）と、記録・帳・このゲームについて などを `Core.screens`（`<section data-screen="…">`、入口は `<a href="#kiroku">`）で別の画面に分け、1画面に縦に積まない。1画面の見出しは5まで・長さはスマホ3画面分まで・畳みは1段（[ui-rules.md](ui-rules.md) U10〜U12。分けたページは ui-check が落とす。2026-11-23 satou さん「ペライチで見づらい」） | scripts/fixtures/ui/screens.html |
| ホームの題 | 上の帯の `h1{flex:1}` を題（`h1.title`）が受け継ぐと、縦に並べた画面で余った高さを取って伸び、iPad の縦などで題の下に大きなすき間が出る。`.title` に `flex:none` を書く。QA は 820×1180・390×844・1280×800 で、題の高さが伸びない形（flex:none）と同じかを見る（2026-11-07 `incidents/2026-11-07-title-stretched.md`） | kimari-sagashi |
| 記録の保存 | 記録は localStorage。書けないとき（容量いっぱい・保存を切ったブラウザ）は開いているあいだだけ覚え、保存できないあいだは画面の上に帯（`#savewarn`、`saveWarn(true)`）を出したままにし、保存できたら消す（toast は数秒で消えて見落とす。黙っていると開き直したとき記録が消える）。QA は `Storage.prototype.setItem` を失敗させ、帯が1つ・数秒後も残る・保存できたら消えるかを見る。drift-check の `save:silent` が見る | atsusa-shisu・kippu-10 |
| 知らせ | 数秒で消える知らせ（`.toast`）は画面の下に重なるので、`pointer-events:none` を付けて下のボタン（次へ・ここで降りる）を押せるままにし、新しい知らせを出すときは前のものを消す（重ねない）。読み上げは `role="status"` か `#live`。drift-check とゲームの PR の QA（`scripts/check-game-new.mjs`）の `toast:blocks` が見る（incidents/2026-11-17-known-game-bugs-spread.md） | seiza-tsunagi |
| ヒント | 1回目は「見るところ」、2回目は（選び肢のある問題なら）まちがいを消して2つにしぼる。選び肢の無い入力式の問題は、2回目も言葉のヒント（答えの一部など）にし、下の「消す」決まりと QA は使わない。消すのは正解でない選び肢のうち最後の1つ以外に決め、まちがいの数で変えない（`cur.wrong` を除いてから数えると、しぼったあとにまちがいを選んだとき消した選び肢が戻る）。画面を作り直したら問題の枠に `tabindex=-1` を付けて `focus({preventScroll:true})`。QA は「ヒント2のあとに残ったまちがいを選ぶと正解だけが残る」「次の問題でフォーカスが問題に移る」を見る。「のこりは○つ」は決まった数でなく、いま押せる選び肢の数を出す（先に最後のまちがいを選んでいると、のこりは正解の1つ）。drift-check の `hint:cut-moves`・`hint:left-fixed` が見る（`incidents/2026-11-07-hint-cut-comes-back.md`） | kenko-minuki |
| 星 | ★の数は `<span class="stars" role="img" aria-label="星Nつ">` に入れ、取れなかった星は ☆（`aria-hidden`）。span に role が無いと aria-label が読まれないことがあり、取れなかった星も ★ だと色だけで分ける。drift-check の `stars:role` が見る（2026-11-07 食中毒よぼうの CodeRabbit） | 食中毒よぼう（作り中） |
| 好きなだけ | チケット・鍵なし。とことん・練習は何回でも。問題は300種類以上。下の「好きなだけ遊べるように」 | どのゲームも（2026-11-06 から） |
| QA | `qa/run.mjs`。乱数で作る所は何百日分も作って確かめる。とことんのように `Math.random` で並べる所も、何百回作って重なり・作れない問題が無いかを見る（5回では0.1%の重なりに当たらない）。押せる所は44px以上（高さ・幅は `Math.round` で丸めてくらべる）、幅320px。画面に入るか・はみ出すかの見た目の検査は、乱数で選んだ1問でなく全部の問題で見る（長い問題を引いたときだけ落ち、ときどき落ちる検査に見える。`incidents/2026-11-17-roppo-next-below-fold.md`）。キーボードで選んだボタンに枠が出る（`all:unset` で消えるので、枠の規則は style の最後に `:is(button,a):focus-visible{outline:…!important}`）。検査で使う問題 id は文字で書かず、データから選ぶ（`G.POOL[2].find(...)`）。別のゲームから写した id はそのゲームに無いことがあり、例外を待つ検査が何も見ないまま通る（drift-check `qa:literal-id`。`incidents/2026-11-07-qa-copied-question-id.md`）。出典の URL があるかは `html.includes("https://…")` で見ず、定義を正規表現で見る（`/const SRC = "https:\/\/laws\.e-gov\.go\.jp\/…";/.test(html)`。includes だと CodeQL が high の警告にし、PR の CodeQL が赤のまま止まる。手元の検査では出ない。drift-check `qa:url-includes`。`incidents/2026-11-11-codeql-url-includes-in-qa.md`） | どのゲームも |

## 好きなだけ遊べるように（寄付で成り立たせる。satou さん 2026-11-06）

satou さん「チケット制はいれる必要ありますか？好きなだけ遊んでほしいです」「広告や課金ではなく、寄付で成立させようとしているモデルです」「同様の問題がでないよう、数を増やしておいてほしいです」。課金ゲームの「遊ぶ量を縛って払わせる」仕組みは、寄付のゲームには合わない。

| # | 決まり | 検査 |
| --- | --- | --- |
| F1 | 遊ぶ量を縛らない。チケット🎫・ライフ・スタミナ・待ち時間・1日の回数の上限を、とことん・練習に入れない。とことんは、まちがえてもヒントを使っても続き、「ここで降りる」で終わる（自己ベストは1回で解いた数） | drift-check `free:ticket`・各ゲームの `qa/run.mjs` |
| F2 | 遊ぶ前の鍵を置かない。上級・とことん・ロング・記事などのモードは、最初から全部遊べる（「○○すると開く」「🔒 ○○のあとで」を書かない）。実績のまだ取っていない印 🔒 は鍵ではないのでよい | drift-check `free:gate` |
| F3 | 毎日1回の「今日のお題」（だれでも同じ）と上級の1日1回は残してよい。そのかわり練習・とことんで、いつでも何回でも遊べるようにする | 各ゲームの `qa/run.mjs` |
| F4 | 登録・名前・メールを聞かない。広告っぽい表示（本物の広告の部品・「動画を見て回復」など）を入れない。×はどこだの広告は架空の遊びの部品 | 「satou さんの好み」と同じ |
| F5 | 応援（Ko-fi）は、結果の画面に1行だけ。遊ぶ前・途中・ポップアップで頼まない。遊んだごほうびや遊べる量と結びつけない（研究の要点 5）。一文は `Core.kofi("楽しめたら", "新しいゲームづくり")`（game-core。手で書かない。drift の core:copy が見る）。一文のあとの丸いカップのボタンと、`<footer>` の「Ko-fi で応援」のボタンの形は game-core が付ける（版10）。動かす・光らせる・大きくするなど、これ以上目立たせない | 各ゲームの `qa/run.mjs` |
| F6 | 問題の数を十分に持つ。とことん・練習で出る問題は300種類以上を目安にし、1回のとことんの中では全部出し切るまで同じ問題を出さない。作れるゲーム（種から作る）は作り方の幅を広げ、一次資料が要るデータ（条文・星・色・辞書）は資料で確かめた分だけ足す（作り話で足さない） | 各ゲームの `qa/run.mjs` に「とことんの並びを何百回作って、1回の中で重ならない」と「種類の数」 |
| F7 | 今日のお題・上級の選び方は変えない（過去の日の問題が変わる）。データを足すときは最後に足し、過去の日の問題が同じままか QA で比べる | 各ゲームの `qa/run.mjs` |

## だれでも遊べるように（色覚・ディスレクシア・弱視・キーボード・動き・ジェンダー。satou さん 2026-11-05）

satou さん「色覚異常や、ディスレクシアの人でも遊べるようにしたい」「他に配慮できるものがあれば、できるだけ」「ジェンダーバイアスも取り除く」。

### 共通の部品（どのゲームにも同じものを入れる）

| 部品 | 入れ方 | 守ること |
| --- | --- | --- |
| 見やすさの設定 `template/a11y/a11y.html` | 中身をそのまま `index.html` の `</head>` の前に写す（直すのはひな形だけ）。設定を開くリンク・ボタンに `data-a11y-open` を付けてホームに置く | 読みやすい文字（BIZ UDP ゴシック・行間1.7〜1.8）・色の見分けを助ける・動きを減らす（端末の「視差効果を減らす」で自動で入る）・読み上げ（端末の中の声だけ。外へ送る声は使わない）・ふりがな（`<ruby class="a11y-rb">` を置いたゲームだけ）。設定は同じサイトのゲームどうしで共通（localStorage `a11y-v1`） |
| 検査 `template/qa/a11y.mjs` | `qa/a11y.mjs` に写し、`qa/run.mjs` の最後で `node qa/a11y.mjs` を回す（落ちたら QA も落とす）。遊ぶ画面までの押し方は `qa/a11y.json` の `screens` | コントラスト 4.5:1・字間を広げても崩れない・動き続けない・Tab の枠・名前の無いボタン・知らせの場所・斜体・決めつけの言葉。許すときは `qa/a11y.json` に理由（理由の無い許しは落ちる） |

### 各ゲームで作るときの決まり

| # | 決まり | 出典 |
| --- | --- | --- |
| A1 | 色だけで分けない。正解・まちがい・選んだ・済み・種類などは、色に加えて形・記号（✓ ✕ ● ▲ ■）・模様・文字のどれかでも分かるようにする。ふだんからそうし、「色の見分けを助ける」（`html.a11y-cvd`）では色そのものも見分けやすい組（青と橙など）に替える。`qa/run.mjs` に「記号・文字が出ている」検査を足す | [WCAG 2.2 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)・[Game Accessibility Guidelines（色だけで伝えない）](https://gameaccessibilityguidelines.com/) |
| A2 | 色を当てるゲーム（重ね染めなど）は色そのものが遊びなので、数字（濃さ・赤み/青み）や言葉の手がかりも出し、色覚の人も近づけられるようにする | 同上・[カラーユニバーサルデザイン推奨配色セット](https://jfly.uni-koeln.de/colorset/) |
| A3 | 字と地のコントラストは 4.5:1 以上（24px 以上・太字 18.7px 以上は 3:1）。押す所の縁・記号は 3:1 以上。地に絵・グラデーションがある所は qa/a11y.mjs が測れないので、地の色だけにした画面でも自分で測る（html・body の模様は地の色で測る） | [WCAG 2.2 1.4.3・1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| A4 | 文は短く、左寄せ。斜体にしない。全部大文字・長い太字の段落を作らない。地は真っ白より生成り色。1行は短めに | [BDA Dyslexia Style Guide](https://www.wigan.gov.uk/Docs/PDF/Business/Professionals/SEN/HEFA/Dyslexia-Style-Guide.pdf) |
| A5 | 拡大を禁じない（`user-scalable=no` を付けない）。字間・行間を広げても崩れないように、高さを決め打ちした箱に字を入れない | [WCAG 2.2 1.4.4・1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) |
| A6 | 全部をキーボードでも遊べる（押す所は `button`。なぞる操作には押すだけの方法も置く）。片手・指1本で遊べる | [WCAG 2.2 2.1.1・2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)・Game Accessibility Guidelines |
| A7 | 正解・まちがい・ヒントの知らせは `aria-live="polite"` か `role="status"` の所に文字で出す（読み上げソフトに届く）。読み上げたい問題文・知らせに `data-a11y-say`。html の class は `classList` で足し引きし、`className =` で丸ごと書き換えない（設定の印 a11y- が消える） | [WCAG 2.2 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) |
| A8 | 音だけで知らせない（音には必ず文字・絵の知らせを添える）。振動・点滅は「動きを減らす」で止める。1秒に3回より多く光らせない。点滅は `step-end` で「見える・消える」の2つだけにする（`steps(2)` だと半分の濃さの時ができ、コントラストの検査が時刻しだいで落ちる。incidents/2026-11-05-batsu-blink-half-opacity.md） | [WCAG 2.2 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)・Game Accessibility Guidelines |
| A9 | 時間制限を付けない（もとからの決まり）。説明はいつでも開き直せる | [WCAG 2.2 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) |
| A10 | 役割や性別を決めつけない。登場人物は男女や年齢がかたよらないよう混ぜ、職業・家事・趣味を性別で決めない。呼び方は「さん」でそろえる（「くん・ちゃん」で性別を分けない）。「主婦→家事をする人」「ビジネスマン→会社員」「看護婦→看護師」などは言いかえる（一覧は `qa/a11y.mjs` の WORDS）。条文・判例の引用は原文のまま変えない。辞書（JMdict など）から問題を作るゲームは、作る段階で WORDS の言葉を外す（あとから外すと過去の日の問題が変わるので、区切りの日を決めて選ぶ所で外す。2026-11-06 satou さん「これからの問題だけ外す」） | [UNESCO: Promoting gender equality through textbooks](https://webarchive.unesco.org/web/20170509214808/http://unesdoc.unesco.org/images/0024/002473/247337e.pdf)・[欧州評議会：ジェンダーに配慮した言葉](https://rm.coe.int/168070ab79) |
| A11 | 説明・知らせ・問題文・ヒント・選び肢は「やさしい日本語」で書く（問題は正解を1つにし、選び肢どうしを重ねない。条文をそのまま出さない。PR #1 の前に `node scripts/game-ja.mjs --dump` を読む。[game-ja.md](game-ja.md)）：一文を短く（目安40字）、一文に一つのこと、むずかしい言葉・二重否定・あいまいな言い方を避ける。むずかしい漢字の言葉には `<ruby class="a11y-rb">漢字<rt>かんじ</rt></ruby>` でふりがなを付ける（設定の「ふりがなを出す」で出る）。漢字を当てる・読むゲームの問題そのものには付けない | [出入国在留管理庁・文化庁「在留支援のためのやさしい日本語ガイドライン」](https://www.moj.go.jp/isa/support/coexistence/04_00004.html)・BDA Dyslexia Style Guide |
| A12 | 遅い回線・古い端末でも開ける：はじめに読むファイル（index.html と同じサイトのスクリプト・データ）は合わせて 1.5MB 以下（`qa/a11y.mjs` が見る）。オフラインでも遊べる（PWA） | [web.dev: Fast load times](https://web.dev/explore/fast) |

- 磨くとき（手順 B）は、`node qa/a11y.mjs` が出す色覚の見え方の絵（`qa-report/a11y-*-P型.png` など）を自分で見て、色だけで分けている所が無いか確かめる。

## 引き継ぎコード（別の端末へ記録を移す。satou さん 2026-11-05）

ゲームの記録はその端末のブラウザの中だけにあり、機種変更で消える。iPhone の Safari は7日使わないと消すこともある（[WebKit blog: Full Third-Party Cookie Blocking and More](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)・[web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web)）。サーバーを置かず、記録を「コード」と「QR」にして移す。

| 部品 | 入れ方 | 守ること |
| --- | --- | --- |
| `template/transfer.js` | そのまま `transfer.js` に写し、`index.html` の `</head>` の前（ゲームの script より前・`defer` なし）に `<script src="transfer.js" data-game="<リポジトリ名>" data-keys="<記録のキー>"></script>`。ホーム（いつも出るフッターなど）に `<a href="#" data-hk>引き継ぎ</a>` を置く。`sw.js` の `SHELL` に `./transfer.js` を足して `CACHE` の版を上げる | 直すのはひな形だけ（各ゲームは写す。版は `引き継ぎの版:` の行）。同じサイト（satou-aaaaa.github.io）のゲームは localStorage を分け合うので、`data-keys` には自分の記録のキーだけを書く（`*` だけは不可。`xdoko-*` のように頭の文字なら可。全部のゲームで分け合う `a11y-v1` は入れない：取り込むとほかのゲームの設定まで変わる） |
| `template/qa/transfer-check.mjs` | `qa/` に写し、`qa/run.mjs` の最後で `checkTransfer({ browser, url, game, sample, check, open })` を呼ぶ。`sample` はゲームが読める記録 | 書き出し → 別の端末で QR の URL を開いて取り込み → 同じ記録・前の記録は控え・控えに戻せる、写しまちがい・別のゲーム・知らないキー・HTML の印の文字・新しい版のコードを弾く、ボタン44px以上 |

- 取り込みは上書きなので、必ず確認の画面を出し、前の記録を控え（`hk-backup:<ゲーム>`）に残して「控えに戻す」で戻せるようにする（部品がやる。控えを先に書き、書けなければ入れ替えない）。
- コードは他人から届くこともある。部品は記録の中に `< > " ' ` + "`" + ` が入ったコードを弾く（ゲームは記録を innerHTML に入れるので、作ったコードでスクリプトを入れられないように。2026-11-05 CodeRabbit が6本で指摘）。ゲーム側も、記録の値を画面に出すときは数なら `Number()`、文字なら `esc()` を通す。縮めたコードは広げる途中でも大きさを数え、4MB を超えたらやめる（小さなコードが何百MBにも膨らむと、開いただけでタブが固まる。部品がやる）。
- 控えは、その中身の写しがほかに無いあいだは上書きしない。取り込むときはいまの記録を先に控えにし（書けなければ入れ替えない）、控えに戻すときは入れ替えが済むまで控えに触らない（控えそのものが戻したい記録のただ1つの写し。部品がやる。2026-11-05 条文討伐 #6 で CodeRabbit が指摘）。
- ゲームが記録を読む前に入れ替えるため、部品は sessionStorage に預けてページを読み直す。ゲーム側で `load` の形を変えたら `sample` も合わせる。
- QR の中身は `ページの URL#hk=コード`。`#` より後ろはサーバーへ送られない（[MDN: URL.hash](https://developer.mozilla.org/docs/Web/API/URL/hash)）。外へ通信しない決まりのままでよい。
- iPhone はブラウザ（Safari）とホーム画面のアプリで記録が別。ホーム画面のアプリで遊ぶ人は、アプリの中の「引き継ぎ」にコードを貼る（画面にも書いてある）。
- `node scripts/drift-check.mjs` が、PWA のゲームに `transfer.js` が無い・版が古いのを知らせる。

## 保存の読み直し（2つの写しを合わせる。satou さん 2026-11-17「共通化をし、そこを修正する」）

保存に失敗したときの写し `mem` と localStorage を合わせる決まりは、共通部品 `template/store/store.js` だけに置く。ゲームの `load()` は `return GameStore.load(KEY, mem, { v: 1, fresh, tidy, bank, doneOf, bookOf, objs: [...] })` の1つにし、合わせ方を自分で書かない（ちがうところは `join`・`field`・`differ`・`after` などの手で渡す。手の一覧は store.js の頭）。部品は index.html の `<!-- store:begin -->`〜`<!-- store:end -->` に `node scripts/sync-template.mjs <ゲームのフォルダ>` で写す（ファイルを足さないので sw.js の SHELL は変えない）。直すときは store.js と `scripts/check-store.mjs` を直し、写しを配る。まだ切り替えていないゲームは drift-check が `store:load` で出す（incidents/2026-11-17-endless-revive-after-save-failure.md）。

## 共通部品 game-core（小さな関数・はじめての案内・感想。satou さん 2026-11-21「共通部品 game-core」「遊び方を練習1問＋吹き出しに」）

- `template/core/core.js` を index.html の `<!-- core:begin -->`〜`<!-- core:end -->` に `node scripts/sync-template.mjs` で写す（ゲームでは直さない）。ゲームの script より前、`<head>` の中に置く。
- 手で書かない：日付（`Core.today`・`prevDay`・`md`・`dayNo`・`ymAdd`・`untilNext`）・連続（`Core.streak`）・お知らせ（`Core.toast`。読み上げにも届く）・振動（`Core.buzz`。「動きを減らす」では震えない）・`Core.esc`（属性にも入れてよい）・`Core.num`・保存できない帯（`Core.saveWarn`）。手で写すと何通りにも分かれて不具合が出る（incidents/2026-11-21-hand-copied-helpers-drift.md）。
- はじめての案内：初回は「遊び方」の窓を開かず、点数に入らない練習の1問を出して `Core.coach.start(steps, { home })` で吹き出しを2〜4個。`s.tut` は始めたその場で true。くわしい遊び方はフッターに残す。吹き出しは押す所を隠さない（`pos`）。根拠：NN/g「Mobile Instructional Overlays」（前置きの説明は飛ばされ忘れられる・その場で短く）、Andersen ほか CHI 2012（簡単なゲームでは前置きのチュートリアルの効果は薄い）、Apple「Onboarding for Games」（遊びながら教える）。
- 感想：リンクに `data-feedback="fun|bug|data|wish"` を付け、`Core.bindFeedback(() => ({ game, screen, q }))` を1回呼ぶ。全ゲームで1つの Googleフォームの事前入力リンクになる（GitHub のアカウントが無くても送れる。入力は「内容」だけ。名前・メール・記録は入れない）。問題の解説には「この問題のまちがいを知らせる」（data）を置く。
- 検査：`template/qa/core-check.mjs` の `checkCore({ browser, url, check, solve })` を qa/run.mjs から呼ぶ。
- 切り替え（2026-11-22）：`sync-template.mjs` の `migrateCore` が、見やすさの設定のあるゲームへ game-core を入れ、決まった古い形（num・esc・buzz・読み上げの無い toast）を `Core.*` に替え、「感想を送る」を Googleフォームにする（Template sync が全ゲームへ PR）。形のちがう関数（`core:*` が残るもの）とはじめての案内はゲームごとに手で。
- 保存の切り替え（同日）：`migrateStore` が、古い load()（保存の写しを手で合わせる形）のうち `scripts/store-legacy.mjs` の表にある形を `GameStore.load` に替える。表に足すのは `scripts/check-store-legacy.mjs` の3000組の読み比べで GameStore と同じ合わせ方だと分かった形だけ。
- 版5（2026-11-27）：ページの上の右に「？ 遊び方」（`#core-help`）を置き、押すとゲームの `openHow()`（無ければ `dialog#howto`・`#f-how`）を開く。ゲームでは置かない・動かさない（U13）。このページの script のエラーで、ページの上に不具合の帯（`#core-err`）を出し、本人が「不具合を知らせる」を押したときだけ感想フォームが開く。エラーの文は保存も自動送信もしない。外へ自動で送る通知・遊んだ数の集計は作らない（外のサーバーへ送ると IP が必ず届くため。satou さん 2026-11-27「個人データ・個人情報をとらない」）。
- 版9（2026-11-27）：「？」は 44px の丸。いつも空けるのはやめ、ホームで重なるときだけ要るぶん空ける。空けると1画面目のボタンが外へ出るホームと、ほかの画面（# の付く画面）では、重なるあいだ隠す（フッターの「遊び方」は残す）。Core.screens.route は「戻る」でスクロール位置を当て直さない。手写しの行を Core.* に替える写しは、ゲームの QA が `/…/.test(html)` で見ている行を替えない（`keepQaLines`。incidents/2026-11-27-help-button-pushed-content.md）
- 暗い画面（見やすさの設定 v10、2026-11-27）：「画面の明るさ」（自動・明るい・暗い）。自動は端末のダークモードに合わせる。ゲームの色は書き直さない（a11y.html が :root の色の変数と決め打ちの明るい地を裏返し、足りない字の濃さを足す）。色を変えたくない所は `data-a11y-keepcolor`、canvas の色は `A11y.dark()` を見てゲームが変える。qa/a11y.mjs が「暗い画面」でも字の濃さ 4.5:1 を見る（91本で通ることを確かめて配った）。web.dev「prefers-color-scheme」・Chrome「Dark mode」
- 全ゲームへ写す前：core.js・store.js を変えたら、手元のゲーム（なければ公開リポジトリを clone）で `node scripts/sync-template.mjs <ゲーム>` をかけて `node qa/run.mjs` を回す。ゲームごとの QA は言葉や形を禁じていることがある（例：数字の 188、行末が } のコメント）。見つけた決まりは `scripts/check-core.mjs` に足す。 `template/qa/core-check.mjs` を変えたら、qa/run.mjs から checkCore を呼ぶゲーム（例 shindo-yomi）で回す（呼ばないゲームでは足した検査が動かない）。Selftest の `scripts/check-core-qa.mjs` も作り物の画面で回す（incidents/2026-11-27-core-check-never-ran.md）。

## トークンを節約する（satou さん 2026-11-07「トークンを節約するための改善も」）

ゲームのスレッドは十数本が同時に動くので、1本の読みすぎが全部の利用枠を減らす。出典：[Claude Code: Manage costs](https://code.claude.com/docs/en/costs)（CLAUDE.md は短く・長い出力はしぼる）、[Memory](https://code.claude.com/docs/en/memory)（`@` で取り込んだファイルは全文が毎回読まれる）。

- `index.html`（100〜230KB）・共有フォルダの `preview.html` は丸ごと読まない。`grep -n '関数名\|id名' index.html` で場所を探し、`sed -n '開始,終わりp'` で要る所だけ読む。直すのは Edit で（書き直しで全文を出さない）。
- ほかのゲームを見本にするときも、同じ仕組み（例：`endlessList`・`merge`・`lateDays`）の所だけ grep して読む。
- QA は失敗だけ見る：`node qa/run.mjs 2>&1 | grep -v '^✓' | tail -40`。全部通った回の ✓ の行を会話に流さない。
- この手順書も、要る節だけ読む（`grep -n '^##' routines/game-dev.md` で見出しを見てから）。
- 各リポジトリの `CLAUDE.md` は `AGENTS.md` を `@` で取り込まず、「作業の前に AGENTS.md を読む」の1行にする（`template/CLAUDE.md`）。全リポジトリを入れたクラウドの会話では、`@` だと関係ないゲームの AGENTS.md（1本 8〜12KB、16本で約130KB）まで毎回読まれていた。drift-check が `claude:big-import` で見る。

## A. 新しいゲームを作る：手順ごとの詳しい注意

game-dev.md の手順 A の各番号の元の全文。本体には動作だけを残した。迷ったとき・止まったときはここを読む。

1. 案を3つ出す。どれも上の「好み」に当てはまるか表で確かめる。題材がもう無いかを、[project-practices.md](project-practices.md) のゲームの表を**日本語の題材**（例：`grep -n "防災" routines/project-practices.md`）で探して確かめる。リポジトリ名のローマ字（bousai / bosai）で探さない。プロジェクトのメモリ game-queue に無くても、表にあれば作らない（2026-11-07 「防災の判断」を2本作りかけた。incidents/2026-11-07-same-game-different-romaji.md）。
   題材を決めたら、作り始める前に shared-workflows に Issue「題材: <日本語の題名>（<題材の言葉>）」を立てる（例「題材: 祝日の由来（祝日）」）。同じ題材の言葉を題に持つ「題材:」Issue（not planned で閉じたものを除く）のうち、**番号のいちばん小さいものが担当**。立てたあとで一覧（`gh api "repos/satou-aaaaa/shared-workflows/issues?state=all&per_page=100" --paginate`。検索は索引が遅れるので使わない）を見て、自分より小さい番号があれば作らず、自分の Issue を not planned で閉じる。メモリ game-queue にも1行書くが、担当の正は Issue（メモリは後から書いたほうが勝ち、先の行が消えることがある。2026-11-07「祝日の由来」が2本並行で作られた。incidents/2026-11-07-topic-claim-overwritten.md）。公開したら Issue に公開先を書いて completed で閉じ、やめたら not planned で閉じる。
2. 動く見本（単体の HTML）を Artifact で出し、satou さんに選んでもらう（カード）。
3. リポジトリは [onboarding.md](onboarding.md) 手順0で AI が作る（A：Actions「Create repo」を、担当の Issue 番号 `claim` と題材の言葉 `topic` を付けて起こす。先の担当・公開済みの表にあれば止まる。だめなら B：Chrome。そのときはこのスレッドに satou さんの一言を頼む）。リンクを渡すのは両方使えないときだけ。
4. はじめの commit は README だけ。workflows・`qa/`・本体は同じ PR #1 で入れる（incidents/2026-11-04-new-repo-main-qa-without-qa-dir.md）。PR #1 の中身は `node scripts/new-game.mjs ../<名前>` で、いまのひな形から始める（古いゲームのフォルダから写さない。出た「このあと書くもの」の順に書く）。
5. 上の「共通の形」と「だれでも遊べるように」を全部入れる。AGENTS.md は既存のゲーム（kippu-10 など）を写して直す。既存のゲームを写して作ったときは、元のゲームの言葉（題・札の見出し・判の字など）を新作の `qa/run.mjs` に登録し、残っていれば落とす。登録するのは写し元ごと（写し元の QA が見ているのは、そのまた元のゲームの言葉なので、写すだけでは今の写し元の言葉は見られない。2026-11-11 著作権のきほんに選挙のしくみの「せんきょ」「投票」が残り、レビューで見つかった）。
   共有画像 `tools/make-og.cjs` の問いの場面と選び肢も、このゲームの問題に直す。直したら `node tools/make-og.cjs` で `og.png` を作り直し、同じコミットに入れる（QA は `make-og.cjs` の文字を見て、絵は見ない）。`qa/run.mjs` の「共有画像の正解は、このゲームの答えのどれか」が見る。この検査が無いとき（`new-game.mjs` で始めたときなど）は、新作の `qa/run.mjs` に足す（既存の法律くらし系のゲーム、例 dairi-kimari の `qa/run.mjs` から写す。incidents/2026-11-17-og-scene-left-from-copy.md）。
   `.github/workflows/` は既存のゲームからでなく `template/.github/workflows/` から写す（古いゲームの写しはひな形の直しが届いていない。QA も `template/.github/workflows/qa.yml`（共通部品 game-qa を呼ぶ。検査の名前は `qa / qa` で、main の必須チェックと Auto merge の `require_checks` に書く）を写す）。PR #1 を出す前に、shared-workflows で `LOCAL_ROOT=<clone の親> REPOS=<リポジトリ> node scripts/drift-check.mjs` を回し、出た行を直す（2026-11-05 あみだ配達・ことばならべ・ひかり道が、前の日に直した link-check の設定なしで出た）。PR #1 が1日以上止まったあとでマージするときも、まず shared-workflows を `git pull origin main` で新しくし（古いままだと新しい検査が動かない）、`node scripts/sync-template.mjs <ゲームのフォルダ>` で写し直し、drift-check をもう一度回してから（2026-11-11 標識よみは2日のあいだに共通の決まりが7つ増えていた。`incidents/2026-11-11-codeql-url-includes-in-qa.md`）。
   あわせて shared-workflows を `git pull` してから `node scripts/sync-template.mjs --check ../<ゲーム>` を回し、ちがえば `node scripts/sync-template.mjs ../<ゲーム>` で写す（作っているあいだにひな形の版が上がる。PR の QA の「ひな形の写し」も見る。incidents/2026-11-07-new-game-old-template.md）。
   レビュー（CodeRabbit）がひな形の写し（transfer.js・qa/a11y.mjs・qa/transfer-check.mjs・qa/sw-check.mjs・scripts/setup.sh・共通部品の呼び出し）に指摘したら、ゲームでは直さず、その日のうちに shared-workflows でひな形を直す PR を出し（直さない指摘は理由を返す）、直したら版を上げて全部のゲームへ配る。ゲームの PR は待たずに進めてよい（2026-11-07 同じ指摘が新作ごとに繰り返された。`incidents/2026-11-07-game-template-review-gaps.md`）。
   写しのファイル（transfer.js・depth.js・qa/a11y.mjs など）は、ひな形の `.coderabbit.yaml` の `path_filters` でゲームの PR のレビューから除いてある（`scripts/check-coderabbit-copies.mjs` が見る）。index.html の中の写しへの指摘は、Issue に写す前に同じ指摘が無いか探し、ひな形のどのファイルの何行かを書く（incidents/2026-12-18-template-copy-review-pileup.md）。
   写したとき、写し元の言葉はすぐ前の写し元の言葉も（写し元の写し元だけで止めない）。ゲームごとに手で書く5か所（`<meta name="description">`・遊び方の場面と答えの幅・2段目の名前・ホームの1行目・2段目のまちがいの案内）は必ず書き直し、`qa/run.mjs` にそれがこのゲームの名前と幅で書いてあるかの検査を置く（incidents/2026-11-18-game-copy-hand-written-text.md）。`index.html` の外の手書きの文（`manifest.webmanifest` の `description`・感想フォーム `feedback.yml` の入力例）も書き直し、QA で見る（incidents/2026-11-18-game-copy-manifest-feedback.md）。
   画面や data.js を前のゲーム（写し元）から写したときは、PR #1 の前に `node scripts/check-copy-leftovers.mjs ../<写し元> ../<ゲーム>` も回す。写し元の data.js の答え（TERMS）・2段目（GROUPS）・出典名（SRC）とそれを切った語が残っていれば落ちる。手で書く写し元の言葉の表は、案内の文に残った言葉（「春分・秋分か」など）を見落とす（incidents/2026-12-03-game-copy-leftover-hint.md）。
6. `node qa/run.mjs` が全部通ってから PR。記録のキー（localStorage）は `<短い名>-v1` のように短くし、ほかのゲームと重ならないことを確かめる（同じ github.io の下なので、重なると記録が混ざる）。確かめ方：`gh api -X GET search/code -f q='"<キー>" user:satou-aaaaa'` で全部のリポジトリを探し、さらに各ゲームの `data-keys` の `xdoko-*` のような「* で終わる名前」に新しいキーが前方一致しないかも見る（引き継ぎコードは * を前方一致で読む）。探せなかったら先へ進まない。並行して作っている新作とぶつからないよう、決めたキーを手順1の「題材:」Issue の本文に書き、開いている「題材:」Issue のキーとも比べる（番号の小さい Issue が先に取ったキーを使う）。`chosakuken-v1` のような長い名前は Secret scan（gitleaks）が `data-keys=`・`KEY =` の値を鍵と読み違えて PR #1 が落ちる（2026-11-11 著作権のきほん）。落ちたら、まずキーを短い名前に替え、新しいキーで上の重なりの確かめをやり直して「題材:」Issue のキーも書き直す（squash マージのあと main への push でも Secret scan が回り、そのときは最後の中身だけを見るので、替えておけば main では出ない）。PR の古いコミットに残った分は、誤検知と確かめたうえで全部、指紋（`<コミットの全 SHA>:<ファイル>:<規則>:<行>`。Secret scan の要約のファイル・行・規則・コミットから作るか、手元で `gitleaks git --log-opts="origin/main..HEAD" --redact -v` を回して `Fingerprint:` の行を写す）を`.gitleaksignore` に理由つきで書く（数は結果に合わせる）。`sw.js` を含む PR は `@coderabbitai review` とコメントし、レビューを読んでから手でマージする。
   - 日本語の検査 `node scripts/game-ja.mjs --strict ../<ゲーム>` も PR の前に回す。PR の Game QA だけが回し、ゲームの `qa/run.mjs` には入っていない（incidents/2026-11-30-new-game-ja-check-only-in-ci.md）。
   - 今日の問題で「この形の問題なら」を確かめる検査は、その形が出る日を選んでから確かめる（今日の問題の形は日によって変わる。`QA_SHIFT_DAYS` が無いときは、その形になる日まで進める）。形を足したら、前からの検査が日によって落ちないか、30日分ずらして回す（`incidents/2026-11-17-known-game-bugs-spread.md`。kengen-check・kyukoku-mei）。時計を止めるなら日付を外から変える口（`QA_DATE=YYYY-MM-DD` か `QA_SHIFT_DAYS`）を付ける（落ちた日が過ぎても、ci-failure の Issue に書かれた日で再現できる。drift-check `qa:today-only`）。古いタブ・別のタブの検査は、押したあとに次の問題へ替わるのが正しい動きなので、押す前に読んだ問題で続き（文を選ぶ・決定）を押さず、押したら画面を読み直して確かめる。日付で変わる画面の検査は14日分以上回す（`incidents/2026-11-18-qa-passes-only-some-days.md`。sagi-minuki）。読み直す（reload）と検査用の今日（setToday など）は消えるので、読み直したら入れ直す。「n 日前」を見る検査は、その日が前の月になる日（月の1日など）でもカレンダーの月を合わせる（`incidents/2026-11-22-qa-rots-with-date.md`）。QA の時計は始めに決めた「今日」の昼に止める（Playwright の `context.clock.setFixedTime`。0時をまたいだ実行で、検査の「今日」とページの「今日」がずれて落ちる。止めた時計と Node の時刻を比べる検査（引き継ぎの transfer-check）は止めない。`incidents/2026-12-01-qa-midnight-crossing.md`）。この止め方は、`scripts/sync-template.mjs` が `qa/run.mjs` に毎晩かける（時計を止めていない QA は TODAY の昼に止める pinClock、「今日」を SHIFT 日ずらす QA は pinShift。書きかえの形は `scripts/game-patterns.mjs`、違うゲームは drift-check の `qa:clock-unpinned`・`qa:shift-unpinned` が出す）。0時をまたぐ QA の再現は `TZ=Asia/Tokyo faketime -f '@2026-12-31 23:59:50' node qa/run.mjs`（始めが 23:59:30 でも、QA が30秒で終わるゲームはまたがない。`incidents/2026-12-23-qa-midnight-pin.md`）。検査で問題やお話を決まった id で選ぶとき（練習で選ぶ・形の見本にする）は、今日の問題・上級と重ならない id をデータから選ぶ（重なる日だけ「おさらい」「途中経過」などの検査が落ちる。mukashi-narabe・amida-haitatsu）。
   - 印刷用の紙（`print.html` など、A4 の `.page`）を持つゲームは、QA で「はみ出さない」だけでなく「下に 5mm 以上の空きがある」も見る。字の形は手元と CI でちがい、手元でぎりぎり入っても CI ではみ出す（`incidents/2026-11-11-yarikuri-print-overflow-ci.md`）。
7. マージの直前にもう一度 `node scripts/sync-template.mjs --check ../<ゲーム>` を回す（PR を出したあとにひな形の版が上がることがある。ちがえば写して push し直す）。Pages を main のルートで公開する（[onboarding.md](onboarding.md) 手順5の1）。`node scripts/drift-check.mjs` に `pages` の行が出ないこと、Actions の Post-deploy check が緑になったことを見るまで、X などで紹介しない（2026-11-04 3本が 404 のまま紹介された。incidents/2026-11-04-pages-never-enabled.md）。
8. shared-workflows に PR を1つ出し、一覧に足す（[onboarding.md](onboarding.md) 手順3）。足すのは次の3か所だけで、どれも**名前の ABC 順の位置**に1行入れる（末尾に足さない。並行の新作の PR が同じ所に足すとぶつかる。2026-11-07 #184 が3つの PR とぶつかった。incidents/2026-11-07-repo-list-conflicts.md）。
   - [repos.txt](../repos.txt) に `<名前> game`（ワークフロー・巡回・監督・週次まとめはここを読む。ほかのファイルに一覧を書かない）
   - [project-practices.md](project-practices.md) の「ゲーム」の表に1行
   - 中身に事実・出典があり、巡回で特に照らすことがあれば [repo-patrol.md](repo-patrol.md) の「ゲームで特に照らすこと」に1行（無ければ足さない）
   Lint（`node scripts/check-repo-lists.mjs`）が、並び・ゲームの表の抜け・ほかのファイルに書いた一覧を見る。
   何本かまとめて作るときも、公開した日のうちに出す（全部そろうまで溜めない。公開済みの分を1本の PR にまとめてよい）。足し忘れは翌朝の Common check が Issue「一覧に無い公開リポジトリ」に出す（2026-11-27 公開済みの17本が溜まっていた。incidents/2026-11-27-new-games-missing-from-repos-list.md）。
9. 公開を知らせたら、同じターンで次の候補（「題材:」Issue の候補の列の番号順。作りかけが2本あれば始めない：game-factory.md）の手順1に入る。satou さんの返事を待たない（2026-11-07「止めずに、進め続けてください」）。レビュー待ちなどで止まるときは、再開の予約（send_later など。ほかの AI は [tool-map.md](tool-map.md)）を入れてからターンを終える。予約なしで終えない（incidents/2026-11-07-new-game-stopped-after-publish.md）。

## 文字の大きさ・音・成績・お知らせ・長く遊んだら知らせる（satou さん 2026-11-26）

ゲームでは作らず、共通部品を使う（`node scripts/sync-template.mjs` が写す。写しは直さない）。

- 文字の大きさ（小・中・大）と音（なし・小・ふつう）と長く遊んだら知らせる時間（知らせない・30・60・90分）は、見やすさの設定（`template/a11y/a11y.html` v9）の窓にある。全ゲームで同じ設定を使う。
  - 文字：ゲームは rem で書く。大きさを自分で決めたいときは CSS に `html.a11y-fs1〜3{font-size:…px}` を書く（書かなければ 0.9・1.2 倍）。ホームに「文字 あ・あ・あ」は置かない（フッターの「見やすさ」と二重。U2。古いゲームのものは sync-template の dropFsRow が消す。`fsGet()`・`fsSet()` は共通の設定を使う（migrateFs））。
  - 音：Web Audio は `ctx.destination` につなぐだけでよい（部品が音量のつまみをはさむ）。自分で音量の設定を作らない。
- 成績・お知らせ・長く遊んだら知らせるは `template/kiroku/kiroku.js`（index.html の kiroku:begin〜end）。
  - home() で `Kiroku.note(() => ({ s, tally, ach }))` を呼ぶ（sync-template の migrateKiroku が足す）。フッターに「成績」が出て、同じ端末で遊んだ全ゲームの成績が同じ形で見られる。
  - 遊び方が変わる更新をしたら、index.html に `<script type="application/json" id="game-news">[{"d":"YYYY-MM-DD","t":"変わったこと1文"}]</script>` を足す（新しいものを上に）。戻ってきた人に一度だけ出る。全ゲーム共通の知らせは kiroku.js の COMMON_NEWS。
  - 外へは何も送らない。保存は端末の `a11y-v1`（設定）・`kiroku-v1`（成績のまとめ）・`news-v1`（どこまで見たか）だけ。
- ゲームの関数や QA を書きかえる写し（sync-template の migrate〜）を足したら、書きかえる所の形（正規表現が当たる書き方）を全ゲームで数え、形ごとに1本以上を手元で写して `node qa/run.mjs` を回してからマージする（多数派の見本だけで確かめない。incidents/2026-11-27-migrate-fs-qa-old-shape.md）。
- 答えが漏れないか（読み上げ・選び肢の説明に答えやほかの選び肢の名前が入らないか）の検査は、その日の問題の組だけでなく、全部のデータ（全部の組）で見る。日付で組が決まると、組み合わせが出る日まで落ちない（2026-11-30 chizu-kigo。incidents/2026-11-30-chizu-kigo-alt-names-other-symbol.md）。
- ゲームの働きを共通部品へ移す写しは、ゲームに残る古い入口（ボタン・CSS・押したときの処理・その QA）を消す処理も同じ PR に入れる。値の読み書きだけ移すと、同じ働きの入口が2つ残る（2026-11-26 の migrateFs のあと、180本のホームに「文字 あ あ あ」が残った。incidents/2026-11-29-home-max-duplicate-font-size.md）。
- 出典：WCAG 1.4.2 Audio Control・1.4.4 Resize Text・4.1.3 Status Messages、Game Accessibility Guidelines、Xbox Accessibility Guideline 105、Chrome の Web Audio の自動再生の決まり、厚生労働省「情報機器作業における労働衛生管理のためのガイドライン」（一連続作業 1 時間まで）。
