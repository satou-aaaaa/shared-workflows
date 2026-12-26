# 本番に出した版を戻す（公開した版が壊れていたとき）
<!-- style: v1 -->

## 目的
有料サービス（Cloudflare Workers）や、ゲーム・HP（GitHub Pages）に出した版が壊れていたとき、何分で・どの手で戻すかを迷わず決める。
（2026-12-26 ツールの調査。戻し方がどの手順書にも無かったため。漏えい・個人データが絡むときは先に [incident-response.md](incident-response.md)）

調べた要点と出典：
- Workers は、直近100版のどれかを「ロールバック」で全トラフィック100%の新しいデプロイとして出し直せる。30日より古い版は消えて戻せない。Durable Object の形を変えた版をまたぐ戻し、無くなった R2・KV・キューを指す版への戻しは止まる。D1 などのデータは戻らない（古い版のコードがデータの形の変化でエラーになりうる）。[Cloudflare Workers「Rollbacks」](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks)
- このリポジトリの方針は main へのマージ＝本番（継続的デリバリー）。戻しは「直した PR を1本出して main に入れる」が基本で、ロールバックは急ぐときの手（dev-flow.md L）。

## 使う道具
- Cloudflare ダッシュボード（Workers & Pages → 対象の Worker → Deployments → 戻したい版の「…」→ Rollback）。ここは satou さんの手が要る（Claude の環境に Cloudflare の鍵は無い）。
- コマンドなら `wrangler rollback`（版 ID を渡すか、選ぶ）。鍵のある PC か Actions だけで使う。
- git（`git revert`）と各リポジトリの Deploy ワークフロー。
- Claude が使えないとき：[tool-map.md](tool-map.md)・[without-claude.md](without-claude.md)。

## 手順
1. 壊れ方を1行で書く（どの画面・どの API・いつから）。個人データが見えた・消えた疑いなら、ここで止めて [incident-response.md](incident-response.md) へ。
2. 下の表で戻し方を決める。
3. 戻したあと、本番の画面か API を実際に1回開いて、直ったことを確かめる（出典：同じ画面を最後に開いた時刻を書く）。
4. 原因を調べ、同じ種類が二度と起きない検査を足す（[common.md](common.md)「問題が起きたら」。incidents/ に記録）。

## 迷ったとき

| もし | すること |
| --- | --- |
| 壊れたのは最後の1つのマージだけで、revert が衝突しない | `git revert <マージのコミット>` の PR を出し、CI 緑で main へ。Deploy で戻る |
| お客様が今まさに困っていて、revert を待てない（Workers） | ダッシュボードかロールバックで1つ前の版へ（satou さんに「やること」で頼む）。そのあと revert の PR を必ず出す（出さないと次のマージで壊れた版に戻る） |
| 壊れた版が D1 の形を変えていた（migrations/ に .sql がある） | ロールバックしない。データの形に合う直しの PR を出す（古いコードはエラーになりうる） |
| 30日より古い版・100版より前へ戻したい | ロールバック不可。その版の git コミットを revert して出し直す |
| GitHub Pages（ゲーム・HP） | 直した PR か `git revert` を main へ。Pages は main の内容がそのまま出る |
| Actions が支払い上限で動かず Deploy が出ない | プロジェクトの決まりどおり、手元のテストが緑なら手元から Deploy する（PR に結果を書く） |
| どれにも当たらない | 止めて、Issue（ラベル needs-decision）に状況を書く |

## 完了条件
- 本番の画面か API を開いて、壊れていた所が直ったと確かめた。
- revert の PR か直しの PR が main に入っている（ロールバックだけで終わっていない）。
- incidents/ に記録と再発防止がある。

## やってはいけないこと
- ロールバックだけして、main を壊れたままにする（次の Deploy で戻る）。
- main へ直接 push・force push する。
- テストを外して通す。
- 鍵・トークンを手順書・PR・チャットに書く。
