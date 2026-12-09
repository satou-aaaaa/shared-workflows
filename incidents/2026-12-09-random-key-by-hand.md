# ランダムな鍵（AUTH_ENC_KEY）を satou さんに手で作らせかけ、渡したコマンドも Windows 標準で動かなかった

- 種類: 手順の抜け
- 場所: coedo-kit の Actions「Setup service」（scripts/setup-service.mjs）・定額評価のログインの準備
- 気づいた人: Claude（プロジェクトのまとめ役）
- 影響: なし（satou さんが実行する前に気づいた）。

## 起きたこと
- 12/9 15:40 JST、定額評価の Google ログインの準備で、AUTH_ENC_KEY（2要素の秘密を暗号にする32バイトの鍵）を PowerShell で作って Cloudflare に貼るよう satou さんに頼んだ。
- 渡した `[RandomNumberGenerator]::GetBytes(32)` は .NET 6 以降だけの関数で、Windows 標準の PowerShell 5.1 では失敗する。

## 原因
- Setup service は ADMIN_TOKEN・Turnstile などランダムな値を自動で作るのに、AUTH_ENC_KEY を作る指定が無かった。ログインの部品（coedo-kit kit/totp.js）を足したとき、Setup service に足すのを忘れた。

## なぜ見つからなかったか
- 「ランダムな値は人が作らない」を書いた決まりが無く、手順書（teigaku-hyoka docs/infra.md 手順5）も「satou さんが作って入れる」のままだった。

## 対策
- [x] 直す: `scripts/setup-service.mjs` に `--auth-key`（Worker に無ければ32バイトを作り、Worker と GitHub の環境の秘密〈控え〉へ。あれば作り直さない）。coedo-kit の Setup service に入力 auth_key。
- [x] 防ぐ: `routines/onboarding.md` 手順6に「ランダムな値（合言葉・暗号の鍵）は人に作らせず Setup service に足す」。`scripts/check-setup-service.mjs` が値の長さ・控えが同じ値か・2回目に作り直さないことを見る。
- [x] 見つける: `scripts/setup-service.mjs` の出力の「✋」に、人の手が要るものだけが出る（AUTH_ENC_KEY は控えと食い違うときだけ✋）。
