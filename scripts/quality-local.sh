#!/usr/bin/env bash
# push の前に、CI の「Design doc の check」と同じ検査（整える点数・層・テスト名・カバレッジ）を手元で回す。
# 使い方：bash ../shared-workflows/scripts/quality-local.sh [サービスのフォルダ（省略すると今のフォルダ）]
# 12/22：整える点数（refactor）の悪化を push のあとで CI に言われる赤が、複数サービスで続いた。npm test には入っていないので、ここで見る。
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
svc="${1:-.}"
cd "$svc"
git fetch -q origin main 2>/dev/null || true
base=(); git rev-parse -q --verify origin/main >/dev/null && base=(--base origin/main)
node "$here/dev-quality.mjs" check . "${base[@]}" --mode ""
