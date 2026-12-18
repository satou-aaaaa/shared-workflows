#!/bin/bash
# クラウドの Claude が「終わった」と言う前に scripts/check.sh を回す（手元の push フックと同じ中身）。
# 失敗したら exit 2 で Claude に返して直させる。1 など他の終了コードはフックの故障扱いで素通りするので使わない。
# 出典: claude.dev/blog/rethinking-claude-code-best-practices（2026-12-16）Stop フック
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
input=$(cat)
# 直しても通らず無限ループになるのを防ぐ（2回目の停止はそのまま通す。マージ前は CI の Lint が最後の砦）
case "$input" in *'"stop_hook_active":true'*|*'"stop_hook_active": true'*) exit 0 ;; esac
cd "$CLAUDE_PROJECT_DIR" || exit 2
# 変更が無い（調べものだけの）回は回さない
[ -n "$(git status --porcelain)" ] || [ -n "$(git log '@{u}..' 2>/dev/null)" ] || exit 0
if timeout 540 bash scripts/check.sh >&2; then exit 0; fi
echo "scripts/check.sh が失敗した。直してから終わること。" >&2
exit 2
