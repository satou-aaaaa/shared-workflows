#!/usr/bin/env bash
# Create repo（.github/workflows/create-repo.yml）の「題材の言葉がゲームの表にもうあるか」の判定を、表の行の見本で試す。
# 最後の列（決まり・注意）に「〇〇よみと重ねない」とあるだけでは止めない（incidents/2026-12-01-create-repo-topic-in-note-column.md）。
# 判定は create-repo.yml の ROWS_SED をそのまま使う。
set -euo pipefail
cd "$(dirname "$0")/.."
f=$(sed -n "s/^ *ROWS_SED='\(.*\)'$/\1/p" .github/workflows/create-repo.yml)
[ -n "$f" ] || { echo "✗ create-repo.yml に ROWS_SED='…' が無い" >&2; exit 1; }
fail=0
try() { # 表の行 題材の言葉 期待（1=もうある 0=無い）
  local got=0
  if printf '%s\n' "$1" | grep '^| ' | sed -E "$f" | grep -q -F -- "$2"; then got=1; fi
  if [ "$got" != "$3" ]; then echo "✗ Create repo の題材の判定: 「$2」は $([ "$3" = 1 ] && echo もうある || echo 無い) のはずが、ちがった（$1）" >&2; fail=1; fi
}
row='| hakumei-yomi（薄明よみ） | 学習ゲーム（理科・暦・薄明） | hakumei-yomi `AGENTS.md` | 今日の5問・常用薄明 | 中身は国立天文台だけ。うるう年よみと重ねない |'
try "$row" うるう年 0
try "$row" 薄明 1
try "$row" 常用薄明 1
try '| shio-yomi（潮よみ） | 学習ゲーム（理科・大潮） | shio-yomi | 大潮・小潮 | 月の形よみと重ねない |' 大潮 1
try '題材の説明に うるう年 とあるだけの行' うるう年 0
[ "$fail" = 0 ] && echo "✓ Create repo の題材の判定（最後の列の「重ねない」では止めない）"
exit "$fail"
