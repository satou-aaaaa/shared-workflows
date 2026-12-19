#!/usr/bin/env bash
# PC の WSL ランナー（~/runners/<repo>）の「動いているのに仕事を取らない」「PC が止まっていた間に待ちが切れた」を直す。
# watchdog.ps1 から start-repo-runners.sh のあとに呼ぶ（10分ごと・ログオン時）。起動し直す・やり直す以外はしない（消さない・上書きしない）。
#   1. 待ちが長い：status=queued が STALE_MIN（20分）を超えているのに Listener が生きている → Listener を止める（次の start-repo-runners.sh が起こし直す）。同じ repo は 30 分に1回まで。
#   2. 待ちが切れた：GitHub は24時間ランナーが取らなかったジョブを取り消す。PC が止まっていた間の取り消しのうち、
#      48時間以内・1回目の実行・枝の先頭がまだ同じもの（新しい push に置き換わっていない）だけ、1回だけやり直す（1 repo・1回の呼び出しで5本まで）。
# 使い方: runner-guard.sh [--dry-run]   試験: runner-guard.sh --self-test
# 環境: RUNNERS_DIR（既定 ~/runners）, GH_BIN（既定 gh）, OWNER（既定 satou-aaaaa）, STATE_DIR（既定 ~/.cache/runner-guard）, NOW（試験用の現在の秒）
set -u
RUNNERS_DIR=${RUNNERS_DIR:-$HOME/runners}; GH=${GH_BIN:-gh}; OWNER=${OWNER:-satou-aaaaa}
STATE_DIR=${STATE_DIR:-$HOME/.cache/runner-guard}; STALE_MIN=${STALE_MIN:-20}; DRY=0
mkdir -p "$STATE_DIR"
now() { echo "${NOW:-$(date +%s)}"; }
iso2s() { date -d "$1" +%s; }

guard_repo() { # guard_repo <dir>
  mkdir -p "$STATE_DIR"
  local d=$1 repo; repo=$(basename "$d")
  # 1. 待ちが長いのに Listener が生きている
  local oldest="" id created
  while read -r id created; do
    [ -n "$id" ] || continue
    if [ $(( $(now) - $(iso2s "$created") )) -gt $(( STALE_MIN * 60 )) ]; then oldest=$id; break; fi
  done < <("$GH" api "repos/$OWNER/$repo/actions/runs?status=queued&per_page=30" --jq '.workflow_runs[]|"\(.id) \(.created_at)"' 2>/dev/null)
  if [ -n "$oldest" ]; then
    local mark="$STATE_DIR/$repo.restarted" last=0; [ -f "$mark" ] && last=$(cat "$mark")
    if pgrep -f "$d/bin/Runner.Listener" >/dev/null 2>&1 && [ $(( $(now) - last )) -gt 1800 ]; then
      echo "restart $repo (queued run $oldest waited > ${STALE_MIN}min)"
      [ "$DRY" = 1 ] || { pkill -f "$d/bin/Runner.Listener"; echo "$(now)" > "$mark"; }
    fi
  fi
  # 2. 取り消された（ランナーが取らなかった）ものを1回だけやり直す
  local n=0 rid att sha branch head
  while read -r rid att branch sha; do
    [ -n "$rid" ] || continue
    [ "$att" = 1 ] || continue
    [ "$n" -lt 5 ] || break
    head=$("$GH" api "repos/$OWNER/$repo/git/ref/heads/$branch" --jq .object.sha 2>/dev/null) || continue
    [ "$head" = "$sha" ] || continue
    echo "rerun $repo $rid ($branch)"
    [ "$DRY" = 1 ] || "$GH" api -X POST "repos/$OWNER/$repo/actions/runs/$rid/rerun" >/dev/null 2>&1
    n=$((n+1))
  done < <("$GH" api "repos/$OWNER/$repo/actions/runs?status=cancelled&per_page=30" --jq ".workflow_runs[]|select((.created_at|fromdateiso8601) > $(( $(now) - 172800 )))|\"\(.id) \(.run_attempt) \(.head_branch) \(.head_sha)\"" 2>/dev/null)
}

main() {
  [ "${1:-}" = "--dry-run" ] && DRY=1
  for d in "$RUNNERS_DIR"/*/; do
    [ -f "$d/.runner" ] || continue
    guard_repo "${d%/}"
  done
}

self_test() {
  local t; t=$(mktemp -d); trap 'rm -rf "$t"' RETURN
  mkdir -p "$t/runners/r1" "$t/bin"; : > "$t/runners/r1/.runner"
  cat > "$t/bin/gh" <<'G'
#!/usr/bin/env bash
case "$*" in
  *"status=queued"*) [ -n "${Q:-}" ] && echo "11 2026-12-19T00:00:00Z" ;;
  *"status=cancelled"*) echo "21 1 main aaa"; echo "22 2 main aaa"; echo "23 1 old bbb" ;;
  *"git/ref/heads/main"*) echo aaa ;;
  *"git/ref/heads/old"*) echo ccc ;;
  *"-X POST"*"/rerun"*) echo "$*" >> "$CALLS" ;;
esac
G
  chmod +x "$t/bin/gh"; printf '#!/usr/bin/env bash\nexit 0\n' > "$t/bin/pgrep"; printf '#!/usr/bin/env bash\necho "$*" >> "$CALLS"\n' > "$t/bin/pkill"; chmod +x "$t/bin/pgrep" "$t/bin/pkill"
  local out fails=0; export CALLS="$t/calls"; : > "$CALLS"
  export PATH="$t/bin:$PATH" GH_BIN="$t/bin/gh" RUNNERS_DIR="$t/runners" STATE_DIR="$t/state" NOW=$(date -d 2026-12-19T01:00:00Z +%s)
  ck() { if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ $1（期待 $2 / 実際 $3）"; fails=$((fails+1)); fi; }
  out=$(main); ck "待ちが無ければ Listener を止めない" 0 "$(grep -c Runner.Listener "$CALLS")"
  ck "1回目で枝の先頭が同じ取り消しだけやり直す" 1 "$(grep -c '/runs/21/rerun' "$CALLS")"
  ck "2回目の実行（run_attempt 2）はやり直さない" 0 "$(grep -c '/runs/22/rerun' "$CALLS")"
  ck "枝の先頭が変わった取り消しはやり直さない" 0 "$(grep -c '/runs/23/rerun' "$CALLS")"
  : > "$CALLS"; export Q=1
  out=$(main); ck "20分を超えた待ち＋Listener 生存 → Listener を止める" 1 "$(grep -c Runner.Listener "$CALLS")"
  : > "$CALLS"; out=$(main); ck "同じ repo は30分に1回まで" 0 "$(grep -c Runner.Listener "$CALLS")"
  : > "$CALLS"; rm -rf "$t/state"; out=$(main --dry-run); ck "--dry-run は何も実行しない" 0 "$(wc -l < "$CALLS")"
  [ "$fails" = 0 ] && echo "runner-guard self-test ok" || { echo "runner-guard self-test 失敗 $fails"; return 1; }
}

case "${1:-}" in --self-test) self_test ;; *) main "${1:-}" ;; esac
