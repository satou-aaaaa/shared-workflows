#!/usr/bin/env bash
# ci-failure-issue.yml の「一時的な不調の印」（transient_signature）を、ログの見本で試す。
# 一時的な不調の印があれば何か出し、無ければ何も出さない。手順は ==transient-begin==〜==transient-end== をそのまま使う。
set -euo pipefail
cd "$(dirname "$0")/.."
fn=$(sed -n '/# ==transient-begin==/,/# ==transient-end==/p' .github/workflows/ci-failure-issue.yml | sed 's/^          //')
[ -n "$fn" ] || { echo "✗ ci-failure-issue.yml に ==transient-begin==〜==transient-end== が無い" >&2; exit 1; }
fail=0
try() { # ログの1行 期待（hit=印が出る none=出ない）
  local line=$1 want=$2 got
  got=$(printf '%s\n' "$line" | bash -c "$fn"$'\n''transient_signature')
  if [ "$want" = hit ] && [ -z "$got" ]; then echo "✗ 印が出るはずが出ない: $line" >&2; fail=1; fi
  if [ "$want" = none ] && [ -n "$got" ]; then echo "✗ 印が出ないはずが出た（$got）: $line" >&2; fail=1; fi
}
try "Error: read ECONNRESET" hit
try "wrangler failed: unknown error code 10013" hit
try "Error: Request failed with status code 503" hit
try "curl: (35) OpenSSL SSL_connect: Connection reset by peer" hit
try "HTTP error 502 from registry" hit
try "npm ERR! network request to https://registry.npmjs.org failed, reason: getaddrinfo EAI_AGAIN" hit
try "AssertionError: expected 3 to equal 4" none
try "Error: Process completed with exit code 1." none
try "error TS2322: Type 'string' is not assignable to type 'number'." none
try "ok 500 tests passed" none
[ "$fail" = 0 ] && echo "✓ CI 失敗 Issue の一時的な不調の印（接続の切断・10013・5xx を拾い、テストの失敗は拾わない）"
exit "$fail"
