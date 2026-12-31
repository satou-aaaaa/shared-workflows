#!/usr/bin/env bash
# ci-failure-issue.yml の automerge_settled（Auto merge の失敗のあと、開いている PR が無いか）を、偽の gh で試す。
# 手順は ==settled-begin==〜==settled-end== をそのまま使う。
set -euo pipefail
cd "$(dirname "$0")/.."
fn=$(sed -n '/# ==settled-begin==/,/# ==settled-end==/p' .github/workflows/ci-failure-issue.yml | sed 's/^          //')
[ -n "$fn" ] || { echo "✗ ci-failure-issue.yml に ==settled-begin==〜==settled-end== が無い" >&2; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
try() { # gh が返す数（PR の件数。error は gh の失敗） 期待（settled=0で終わる open=1で終わる）
  local out=$1 want=$2 rc=0
  cat >"$tmp/gh" <<EOT
#!/usr/bin/env bash
if [ "$out" = error ]; then exit 1; fi
printf '%s\n' "$out"
EOT
  chmod +x "$tmp/gh"
  PATH="$tmp:$PATH" GH_REPO=x/y bash -c "$fn"$'\n''automerge_settled' || rc=$?
  if [ "$want" = settled ] && [ "$rc" != 0 ]; then echo "✗ PR が0件なのに『済んだ』にならない（出力: $out）" >&2; fail=1; fi
  if [ "$want" = open ] && [ "$rc" = 0 ]; then echo "✗ 『済んだ』になってはいけない（出力: $out）" >&2; fail=1; fi
}
try 0 settled
try 1 open
try 3 open
try error open
[ "$fail" = 0 ] && echo "✓ Auto merge の失敗は、開いている PR が無いときだけ『済んだこと』と見なす（読めないときは見なさない）"
exit "$fail"
