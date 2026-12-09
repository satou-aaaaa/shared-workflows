# 検証サイトの Staging が、鍵を入れたのに「鍵がまだ無い」で何もしなかった

- 種類: 動作
- 場所: .github/workflows/staging.yml（共通部品）と template/docs/staging-workflow.yml（呼び出しのひな形）
- 気づいた人: Claude（労務の義務パック・スキル採用の検証サイトを初めて出したとき）
- 影響: 検証サイトが出なかった（成功の印のまま何もしていない）。本番・satou さんの作業への影響なし。

## 起きたこと
- 12/9 16:00 JST ごろ、Setup service（staging）で roumu-gimu-pack・skill-saiyo の環境 staging に CLOUDFLARE_API_TOKEN・CLOUDFLARE_ACCOUNT_ID を入れ、D1 の ID を入れる PR をマージした。Actions「Staging」は成功したが、ログでは両方の鍵が空で「検証の鍵がまだ無いので出さない」と飛ばしていた。

## 原因
- 呼び出しのひな形に `secrets: inherit` を書かなかった。共通部品の job に `environment: staging` があれば環境の秘密が読めると考えていたが、実際は呼ぶ側が秘密を渡さないと `secrets` は空だった（出典: https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows ・ https://github.blog/changelog/2022-05-03-github-actions-simplify-using-secrets-with-reusable-workflows/ ）。

## なぜ見つからなかったか
- 鍵が無いときは「まだ準備前」とみなして成功で終える作りにしていた。準備前と、鍵が届かない誤りを見分けていなかった。

## 続けて起きたこと
- 鍵が届くようにした直後、deploy が「register a workers.dev subdomain」で落ちた。検証専用の新しいアカウントには workers.dev の名前がまだ無かった（本番のアカウントは画面で作ってあったので気づかなかった）。

## 対策
- [x] 直す: `template/docs/staging-workflow.yml` に `secrets: inherit`。各サービスの staging.yml にも足す。
- [x] 見つける: `.github/workflows/staging.yml` は、検証の D1 の ID が入っている（仮の 0 でない）のに鍵が空なら、成功にせず落とす（secrets: inherit を見るよう出す）。
- [x] 直す: `.github/workflows/staging.yml` は、workers.dev の名前が無ければ作ってから出す（入力 subdomain、既定 coedoworks-stg）。
