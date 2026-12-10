# 労務の義務パックをよくする（日曜 13:47、service-improve.md の日曜の回から・毎回新しい会話）
<!-- style: v1 -->

先に `common.md` を読むこと。
（satou さん 2026-12-08「セキュリティ・テスト・必要なもの・足りないものを調べて、どんどん自動で追加して」「競合・値段・使いやすさも続けて改善して」）

## 目的
非公開の商用サービス satou-aaaaa/roumu-gimu-pack を、やることの一覧 `docs/roadmap.md` の上から週1つずつ実装し、PR を出して Check ✅ でマージ（= 本番に出る）まで進める。月に1回は競合・値段・使いやすさ・法令を見直して一覧に足す。（2026-12-09 トークン節約で毎日 14:47 の回をやめ、[service-improve.md](service-improve.md) の日曜にまとめた）

## 使う道具
- GitHub（`gh api` の REST。PR・Check の結果・マージ）。
- Web 検索（実装の前に公式の説明や専門家の記事を確かめる。月1の見直し）。
- Playwright（画面の確認。クラウドに入っている）。
- 報告：`message_coordinator` で調整役へ（2026-12-09 から。長いスレッドを起こすとトークンが高くつくため）。satou さんに決めてもらうことは `request_decision` のカード。Claude 以外は `tool-map.md` の置き換え先。

## 手順
1. `git clone https://github.com/satou-aaaaa/roumu-gimu-pack /home/claude/roumu`（あれば `git -C /home/claude/roumu fetch origin main`）。リポジトリの `AGENTS.md` と `docs/roadmap.md` を読む。
2. 開いている PR を見る：`gh api "repos/satou-aaaaa/roumu-gimu-pack/pulls?state=open"`。この手順が出した PR（題の頭が `[自動改善]`）が開いたままなら、新しく作らず、その PR を [pr.md](pr.md) のとおり直してマージまで進めて 8 へ。
3. 日付（日本時間）が1〜7日なら、先に「月1の見直し」（下）をする。
4. `docs/roadmap.md` の「次にやる」の一番上の項目を1つ選ぶ。下の「迷ったとき」の表で「やらない」に当たるなら、その項目を「satouさんに聞く」へ移し、次の項目を選ぶ。
5. その項目のやり方を公式の説明・専門家の記事で確かめる（出典を PR に1行）。
6. `origin/main` から `claude/improve-<日付>` を作って実装する。テストを足す（新しい機能は1本以上、直したバグは再発を見るテスト）。`docs/roadmap.md` の項目を「済み」へ日付つきで移す。
7. 確かめる：`npm test`、`node tools/site.mjs --check`（ページを足したら先に `node tools/site.mjs`）、`npx -y wrangler@4.171.0 deploy --dry-run --outdir dist`。画面を変えたら Playwright でスマホ幅（390px）を開き、JS エラーが無いことを見る。
   同じ PR に、[service-improve.md](service-improve.md)「使われ方のパターンの試験」も入れる（表は roumu-gimu-pack の `docs/usage-patterns.md`。毎回、「未」の行から2〜3行を `test/patterns.test.js` に足す）。
8. PR を出す（題は `[自動改善] <何が変わるか>`、本文に出典と確かめたこと）。Check ✅ になったら squash でマージする（`gh api -X PUT repos/satou-aaaaa/roumu-gimu-pack/pulls/<N>/merge -f merge_method=squash`）。マージが止められたら PR を開けたまま報告に書く。
9. マージ後、Actions「Deploy」が ✅ か見る（`gh api "repos/satou-aaaaa/roumu-gimu-pack/actions/runs?branch=main&per_page=3"`）。❌ なら原因を直す PR を出す（`common.md`「問題が起きたら」）。
10. 報告：マージ・質問・失敗があった回だけ、`message_coordinator` で「satouさんにプロジェクトのチャットで次の文を伝えてください：〈文〉」。文は1件1行（やったこと・PR リンク）。何も無い回は送らない。

## 月1の見直し（毎月1〜7日の回）
1. 競合：「義務と期限」を扱うサービス（SmartHR・freee 人事労務・マネーフォワード クラウド・ストレスチェックの外部サービス）と社労士の顧問料の、値段と新機能を検索する。こちらに無くて50人未満の会社が困るものがあれば、出典つきで `docs/roadmap.md` に1行足す。
2. 値段：`docs/roadmap.md`「定期の見直し」の値段と比べる。値段を変えたほうがよいと思ったら、変えずに `request_decision` でカード（案と理由）。
3. 使いやすさ：Playwright で本番 `https://roumu-gimu-pack.sato1212aaaaa.workers.dev/` をスマホ幅と PC 幅で開き、全部のタブで見本を入れる。迷う所・読みにくい日本語・はみ出しを `docs/roadmap.md` に足す（すぐ直せる小さなものは今日の項目にしてよい）。
4. 法令：厚生労働省の新着（施行日・最低賃金の答申・労働基準法の改正）を検索し、義務の日付・額が変わっていれば一番上に足す。
5. 足した行の分だけ、PR（手順 8 と同じ）に含める。

## 迷ったとき
| もし | すること |
| --- | --- |
| お金がかかる（有料プラン・有料の部品・ドメイン・広告） | やらない。「satouさんに聞く」へ移し、`request_decision` でカード（金額つき） |
| 外へ送る（メール送信の開始・SNS・記事の公開） | やらない。同上 |
| 鍵・パスワードが要る | やらない。satou さんが入れる。報告に1行 |
| `AGENTS.md` の決まりに反する（従業員の名前・給与・勤怠を DB に入れる、書類の代行、義務の key を変える） | やらない。項目を消さずに「やらない理由」を1行添える |
| `sw.js`・`.github/workflows`・`wrangler.jsonc` を変える | 実装してよいが、マージせず PR を開けたまま報告する（本番の出し方・お金に触れるため） |
| 1日で終わらない大きさ | 半分に分けて `docs/roadmap.md` に2行にし、上の半分だけやる |
| 同じ項目で2回続けて Check が落ちた | その項目を一覧の下へ移し、報告に1行。次の回は次の項目 |
| どれにも当たらない | 止めて、報告先スレッドに状況を書く |

## 完了条件
- その日の項目の PR が Check ✅ でマージされ、Deploy が ✅（または、止めた理由が報告に書いてある）。
- `docs/roadmap.md` の「済み」に今日の行がある。
- 1〜7日の回は、月1の見直しで足した行がある（無ければ「変化なし」と PR 本文に書く）。

## やってはいけないこと
- Cloudflare の有料プラン・支払い方法の登録・有料の部品を足す（test/billing.test.js を緩めない）。
- 検査やテストを消す・飛ばす・緩めることで通す。
- リポジトリを公開にする、中身を公開リポジトリ・外のサービスに貼る。
- 鍵を作る・貼る・ファイルに書く。
- MAIL_DRY_RUN を外す（メール送信の開始は satou さんが決める）。
