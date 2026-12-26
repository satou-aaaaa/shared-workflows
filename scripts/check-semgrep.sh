#!/usr/bin/env bash
# ひな形（template/）を Semgrep の自前の規則（scripts/semgrep/rules.yml）で見る。
# 1. 自己テスト：scripts/semgrep/bad.js の5か所が全部当たること（規則が壊れて何も見つけなくなるのを防ぐ）
# 2. 本番：template/ に1件でも当たったら失敗
# 外へ何も送らない（--metrics=off・規則は手元のファイルだけ）。Semgrep は uvx か pipx でその都度動かす。
set -euo pipefail
cd "$(dirname "$0")/.."
ver=1.190.0
if command -v uvx >/dev/null; then sg=(uvx "semgrep==$ver"); else sg=(pipx run "semgrep==$ver"); fi
run() { "${sg[@]}" --config scripts/semgrep/rules.yml --metrics=off --disable-version-check --quiet --json "$@"; }
count() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).results.length))'; }
n=$(run scripts/semgrep/bad.js | count)
[ "$n" -eq 5 ] || { echo "✗ 自己テスト：bad.js で当たるはずの5か所が $n か所（規則が壊れている）" >&2; exit 1; }
n=$(run template | count)
if [ "$n" -ne 0 ]; then
  echo "✗ template/ に危ない書き方が $n か所" >&2
  "${sg[@]}" --config scripts/semgrep/rules.yml --metrics=off --disable-version-check template >&2 || true
  exit 1
fi
echo "OK: semgrep（自己テスト5/5・template/ は0件）"
