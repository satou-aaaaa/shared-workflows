# 有料サービスを日替わりで1つずつよくする（毎日 13:47・毎回新しい会話。労務も含む5つ＋さきよみは月1）
<!-- style: v1 -->

先に `common.md` を読むこと。
（satou さん 2026-12-09「有料の受付を始めるまでに、各サービスの見た目と機能を、他社と比べて遜色ない形にしたい」）

## 目的
コエドワークスの有料サービス（労務・期限番・採用・評価・ワークフローの5つ）を、曜日で1つ選び、そのリポジトリのやることの一覧 `docs/roadmap.md`（機能差の表つき）の上から1つ実装し、PR を出して Check ✅ でマージ（= 本番と検証サイトに出る）まで進める。毎月1〜7日の回は、実装の代わりにその日のサービスの競合・値段・使いやすさ・法令を見直して一覧に足す（木曜の1〜7日はさきよみ）。
日曜は労務の義務パック（roumu-gimu-pack）の日で、[roumu-improve.md](roumu-improve.md) の手順で行う（2026-12-09 satou さんがトークン節約のカードで「両方減らす」を選択。毎日 14:47 の労務の回をここへまとめた）。

## 曜日とサービス（日本時間の曜日）
2026-12-09 satou さん「売れそうなサービスを中心に作り込む。予測市場は売れるかわからないので後回し」→ 労務・期限番・採用・評価・ワークフローの5つを回す。さきよみ（yosoku-game）は月1の見直しだけ。コエド漫画（ai-manga-shi）は同じ日にサービスを閉じたので回さない（戻すときは ai-manga-shi の docs/closed.md）。

| 曜日 | リポジトリ | サービス |
| --- | --- | --- |
| 月 | satou-aaaaa/skill-saiyo | スキル採用 |
| 火 | satou-aaaaa/teigaku-flow | 定額ワークフロー |
| 水 | satou-aaaaa/teigaku-hyoka | 定額評価 |
| 木 | satou-aaaaa/zairyu-kigen | 外国人雇用の期限番（毎月1〜7日の木曜だけは satou-aaaaa/yosoku-game さきよみの「月1の見直し」） |
| 金 | satou-aaaaa/teigaku-flow | 定額ワークフロー |
| 土 | satou-aaaaa/skill-saiyo | スキル採用 |
| 日 | satou-aaaaa/roumu-gimu-pack | 労務の義務パック（[roumu-improve.md](roumu-improve.md) の手順 1〜10 をして、ここの手順は飛ばす） |

## 使う道具
- GitHub（`gh api` の REST。PR・Check の結果・マージ）。
- Web 検索（実装の前に公式の説明や専門家の記事を確かめる。日曜の見直し）。
- Playwright（画面の確認。クラウドに入っている）。
- 報告：`message_thread` でスレッド「有料サービスを他社並みに育てる」（thread_id `cmsg_016UVA486uC94U5oEaJWAobrK5LozXWK457byfxZsymQkU`）へ。satou さんに決めてもらうことは `request_decision` のカード。Claude 以外は `tool-map.md` の置き換え先。

## 手順
1. 上の表で今日のリポジトリ `<repo>` を決める。`git clone https://github.com/satou-aaaaa/<repo> /home/claude/<repo>`（あれば `git -C /home/claude/<repo> fetch origin main`）。`AGENTS.md`・`docs/roadmap.md` を読む。`docs/roadmap.md` が無ければ、月1の見直しの 1〜2 を先にして作る。
2. 開いている PR を見る：`gh api "repos/satou-aaaaa/<repo>/pulls?state=open"`。この手順が出した PR（題の頭が `[育てる]`）が開いたままなら、新しく作らず、その PR を [pr.md](pr.md) のとおり直してマージまで進めて 9 へ。
3. 日付（日本時間）が1〜7日なら「月1の見直し」（下）をして 8 へ。
4. `docs/roadmap.md` の「次にやる」の一番上の項目を1つ選ぶ。下の「迷ったとき」の表で「やらない」に当たるなら、その項目を「satouさんに聞く」へ移し、次の項目を選ぶ。
5. その項目のやり方を公式の説明・専門家の記事で確かめる（出典を PR に1行）。
6. [dev-flow.md](dev-flow.md)「H. テストから作る」に従う：ドックがあるリポジトリは受け入れ条件 `AC-<名前>-<番号>` を足す → 落ちるテストを先に書く（名前に AC の番号）→ 通す。決まり・計算は外を使わないファイルに置く。
7. `origin/main` から `claude/grow-<日付>` を作って実装する。`docs/roadmap.md` の項目を「済み」へ日付つきで移す。確かめる：リポジトリの `AGENTS.md`「push する前の確認」のコマンド全部。画面を変えたら `CHROME_PATH=/opt/pw-browsers/chromium node <shared-workflows>/scripts/ui-check.mjs qa/ui-check.json` も通し、Playwright でスマホ幅（390px）を開いて JS エラーが無いことを見る。
8. PR を出す（題は `[育てる] <何が変わるか>`、本文に出典・確かめたこと・「ADR不要: 理由」か ADR・テストが無理なら「テスト不要: 理由」）。Check ✅ になったら squash でマージする（`gh api -X PUT repos/satou-aaaaa/<repo>/pulls/<N>/merge -f merge_method=squash`）。マージが止められたら PR を開けたまま報告に書く。
9. マージ後、Actions「Deploy」と「Staging」が ✅ か見る（`gh api "repos/satou-aaaaa/<repo>/actions/runs?branch=main&per_page=5"`）。❌ なら原因を直す PR を出す（`common.md`「問題が起きたら」）。
10. 報告：マージ・質問・失敗があった回だけ、報告先スレッドへ `message_thread` で「satouさんに次の文をそのまま post_message で伝えてください（ほかの作業はしない）：〈文〉」。文は1件1行（サービス名・やったこと・PR リンク）。何も無い回は送らない。

## 月1の見直し（毎月1〜7日の回）
1. 競合：`docs/roadmap.md`「機能差の表」の各社の値段・新機能・口コミ（ITreview・BOXIL など）を検索する。こちらに無くて小さな会社（さきよみ・コエド漫画は個人）が困るものがあれば、出典つきで表と「次にやる」に足す。
2. 値段：表の値段と比べる。変えたほうがよいと思ったら、変えずに `request_decision` でカード（案と理由）。
3. 使いやすさ：Playwright で検証サイト（入口は coedo-kit の `links` ブランチの LINKS.md）をスマホ幅と PC 幅で開き、迷う所・読みにくい日本語・はみ出しを「次にやる」に足す。
4. 法令：そのサービスの `docs/research.md`「法令」に書いた法令の改正を検索し、変わっていれば一番上に足す。
5. 足した行を PR（手順 8 と同じ）にする。何も無ければ「変化なし」と PR 本文に書く。

## 迷ったとき
| もし | すること |
| --- | --- |
| お金がかかる（有料プラン・有料の部品・有料 API・ドメイン・広告） | やらない。「satouさんに聞く」へ移し、`request_decision` でカード（金額つき） |
| 新しい種類の個人情報を持つ（コメント欄・読んだ人の記録・カード番号など） | やらない。同上 |
| 外へ送る（新しいメールの種類の開始・SNS・Webhook）・法令の判断が要る | やらない。同上 |
| 鍵・パスワードが要る | やらない。satou さんが入れる。報告に1行 |
| `AGENTS.md` の決まりに反する | やらない。項目を消さずに「やらない理由」を1行添える |
| `.github/workflows`・`wrangler.jsonc`（Cron を足すなど）を変える | 実装してよいが、マージせず PR を開けたまま報告する（本番の出し方・お金・アカウントで5本までの Cron に触れるため） |
| 大きな新機能（新しい画面の群・DB の大きな形の変更） | 先にデザインドックの PR（[dev-flow.md](dev-flow.md)）。その回はドックまで |
| 1日で終わらない大きさ | 半分に分けて `docs/roadmap.md` に2行にし、上の半分だけやる |
| 同じ項目で2回続けて Check が落ちた | その項目を一覧の下へ移し、報告に1行。次の回は次の項目 |
| どれにも当たらない | 止めて、報告先スレッドに状況を書く |

## 完了条件
- その日の項目の PR が Check ✅ でマージされ、Deploy・Staging が ✅（または、止めた理由が報告に書いてある）。
- `docs/roadmap.md` の「済み」に今日の行がある。日曜は見直しの PR がある。

## やってはいけないこと
- Cloudflare の有料プラン・支払い方法の登録・有料の部品を足す（test/billing.test.js を緩めない）。
- 検査やテストを消す・飛ばす・緩めることで通す。
- 「No.1」「無制限」「必ず〜」と書く（景表法）。無料プランを作る。
- リポジトリを公開にする、中身を公開リポジトリ・外のサービスに貼る。
- 鍵を作る・貼る・ファイルに書く。
- roumu-gimu-pack を触る（受け持ちは roumu-improve.md）。
