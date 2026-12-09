#!/usr/bin/env bash
# 鍵（API トークン・合言葉・Webhook の秘密）を、AI を通さず、画面にもログにも残さずに入れる。satou さんの PC（Git Bash・Mac・Linux）で動かす。
#
#   bash put-secrets.sh -R satou-aaaaa/<repo> [-e production] NAME...        # GitHub の環境の秘密へ
#   bash put-secrets.sh -w <worker 名> NAME...                                # Cloudflare の Worker の秘密へ（wrangler login 済み）
#
#   NAME         → 値を聞く。貼り付けても画面に出ない（入力を隠す）
#   NAME=random  → その場でランダムな48字を作って入れる（誰も見ない。ADMIN_TOKEN などの合言葉に）
#
# 決まり（再発防止の検査は scripts/check-put-secrets.sh）:
# - 値はコマンドの引数に書かせない（シェルの履歴・プロセスの一覧に残る）。NAME=<値> は断る。
# - 値は bash の組み込みの printf で gh / wrangler の標準入力へ渡す（gh secret set・wrangler secret put とも標準入力から読む）。
# - 値は表示しない。出すのは名前と字数だけ。set -x（コマンドの書き出し）は切る。
# 出典: GitHub CLI「gh secret set」（値は標準入力か入力欄から） https://cli.github.com/manual/gh_secret_set
#       Cloudflare「wrangler secret put」 https://developers.cloudflare.com/workers/wrangler/commands/#secret-put
set -euo pipefail
set +x
umask 077

repo='' env='production' worker=''
WRANGLER=${WRANGLER:-npx -y wrangler@4.171.0}
usage() { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }
while getopts 'R:e:w:h' o; do
  case $o in
    R) repo=$OPTARG ;;
    e) env=$OPTARG ;;
    w) worker=$OPTARG ;;
    *) usage ;;
  esac
done
shift $((OPTIND - 1))
[[ $# -gt 0 ]] || usage
if [[ -n $repo && -n $worker ]] || [[ -z $repo && -z $worker ]]; then echo "✗ -R（GitHub）か -w（Worker）のどちらか1つを付ける" >&2; exit 2; fi

# 先に全部の名前を確かめる（途中で止まって半分だけ入るのを避ける）
for spec in "$@"; do
  name=${spec%%=*}
  [[ $name =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "✗ 名前は大文字・数字・_ だけ: $name" >&2; exit 2; }
  if [[ $spec == *=* && $spec != "$name=random" ]]; then
    echo "✗ $name の値をコマンドに書かない（履歴に残る）。名前だけ書けば、隠した入力欄で聞く" >&2; exit 2
  fi
done

if [[ -n $repo ]]; then
  command -v gh >/dev/null || { echo "✗ GitHub CLI（gh）が要る: https://cli.github.com/ （入れたら gh auth login）" >&2; exit 1; }
  gh auth status >/dev/null 2>&1 || { echo "✗ gh にログインしていない: gh auth login" >&2; exit 1; }
fi

random_value() { # 48字（英数字だけ。36バイトの乱数 = 288ビット）
  local v=''
  while [[ ${#v} -lt 48 ]]; do v+=$(head -c 36 /dev/urandom | base64 | tr -dc 'A-Za-z0-9'); done
  printf '%s' "${v:0:48}"
}

put() { # $1 名前（値は変数 value から。引数には渡さない）
  if [[ -n $repo ]]; then
    printf '%s' "$value" | gh secret set "$1" -R "$repo" -e "$env" >/dev/null
  else
    # shellcheck disable=SC2086  # WRANGLER は「npx -y wrangler@版」のように分けて渡す
    printf '%s' "$value" | $WRANGLER secret put "$1" --name "$worker" >/dev/null
  fi
}

# 先に全部の値を聞いてから入れる（空で止めたときに、半分だけ入った状態にしない）
names=() values=()
for spec in "$@"; do
  name=${spec%%=*}
  if [[ $spec == "$name=random" ]]; then
    value=$(random_value)
  else
    IFS= read -rs -p "$name の値を貼り付けて Enter（画面には出ません）: " value || true
    echo >&2
    value=${value%$'\r'}   # Windows の貼り付けの改行を落とす
    [[ -n $value ]] || { echo "✗ $name が空。やめました（どれもまだ入れていません）" >&2; exit 1; }
  fi
  names+=("$name") values+=("$value")
done
for i in "${!names[@]}"; do
  value=${values[i]}
  put "${names[i]}"
  echo "✓ ${names[i]} を入れました（${#value}字）" >&2
done
unset value values

if [[ -n $repo ]]; then
  echo "いま $repo の環境 $env にある秘密（名前と日時だけ）:" >&2
  gh secret list -R "$repo" -e "$env" >&2
fi
