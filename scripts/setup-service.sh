#!/usr/bin/env bash
# 新サービスの本番準備（scripts/setup-service.mjs）を、satou さんの PC（Git Bash・Mac・Linux）で動かす入口。
# 親の鍵を隠した入力欄で聞き（画面に出さない・ファイルに書かない）、環境変数で node に渡す。値は引数に書かない。
#
#   bash setup-service.sh <名前> [--plan <key>:<商品名>:<円>] [--admin-token] [--auth-key]
#
# 聞くもの（Enter だけで飛ばせるものは「任意」）:
#   CF_TOKEN_MAKER（必須）・CLOUDFLARE_ACCOUNT_ID（必須）・RESEND_FULL_KEY（任意）・STRIPE_SETUP_KEY（任意）・STRIPE_WORKER_KEY（任意）
# 要るもの: node（22 以上）・gh（gh auth login 済み）・npx。中身と出典は setup-service.mjs の先頭。
set -euo pipefail
set +x
here=$(cd "$(dirname "$0")" && pwd)
command -v node >/dev/null || { echo "✗ Node.js が要る: https://nodejs.org/" >&2; exit 1; }
command -v gh >/dev/null || { echo "✗ GitHub CLI（gh）が要る: https://cli.github.com/ （入れたら gh auth login）" >&2; exit 1; }

ask() { # $1 名前 $2 required|optional。すでに環境変数にあれば聞かない
  local name=$1 need=$2 value
  [[ -n ${!name:-} ]] && return 0
  local hint=''
  [[ $need == optional ]] && hint='。無ければ Enter だけ'
  IFS= read -rs -p "$name の値を貼り付けて Enter（画面には出ません$hint）: " value || true
  echo >&2
  value=${value%$'\r'}
  if [[ -z $value ]]; then
    [[ $need == required ]] && { echo "✗ $name が要る。やめました（まだ何もしていません）" >&2; exit 1; }
    return 0
  fi
  export "$name=$value"
}
ask CF_TOKEN_MAKER required
ask CLOUDFLARE_ACCOUNT_ID required
ask RESEND_FULL_KEY optional
ask STRIPE_SETUP_KEY optional
ask STRIPE_WORKER_KEY optional
exec node "$here/setup-service.mjs" "$@"
