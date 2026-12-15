# 検証サイトの Staging が Cloudflare の一時的なエラー（code 10013）で落ちた

- 種類: 公開・CI
- 場所: .github/workflows/staging.yml の「出す」の段
- 気づいた人: Claude（ログインのリンクの直しを検証サイトへ出したとき）
- 影響: 定額評価・スキル採用の検証サイトへの反映が遅れた。本番への影響なし。

## 起きたこと
- 複数のサービスの Staging が同時に走り、wrangler deploy の最後の deployments の呼び出しが「unknown error code 10013」で落ちた。やり直し（再実行）で成功した。

## 原因
- Cloudflare の API の一時的なエラー。出す段のやり直しが1回（30秒後）だけで、続けて落ちると失敗で終わった。

## なぜ見つからなかったか
- 初回の workers.dev の有効化（10007）だけを想定してやり直しを1回にしていた。同時に出すときの一時的な失敗は想定外だった。

## 対策
- [x] 直す: 再実行で成功を確かめた（teigaku-hyoka の Staging 再実行）。
- [x] 防ぐ: `.github/workflows/staging.yml` の「出す」を最大3回（0・30・90秒待ち）に。
