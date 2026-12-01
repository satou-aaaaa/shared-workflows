#!/usr/bin/env bash
# Actions の同時実行の枠（無料は20ジョブ）が詰まったときに、PR の検査を止める・あとで戻す。
# 手順の正は routines/ci-speedup.md「枠が詰まったとき」。incidents/2026-12-01-automerge-not-rerun.md
#
#   bash scripts/actions-pause.sh list   REPOS_FILE SINCE   # 待ち・実行中を数えるだけ
#   bash scripts/actions-pause.sh cancel REPOS_FILE SINCE   # PR の検査と、それが起こした Auto merge を取り消す
#   bash scripts/actions-pause.sh resume REPOS_FILE SINCE [N]  # 取り消したものを N リポジトリずつ流し直す（既定 10）
#
# REPOS_FILE は1行1リポジトリ（owner なしの名前）。SINCE は ISO 時刻（例 2026-11-30T13:00Z）。これより前の run は触らない。
# 公開（pages build and deployment）と Post-deploy check は取り消さない。
# resume は、PR の head のコミットの run に加えて、workflow_run で動く Auto merge も流し直す。
# Auto merge は main のコミットで動くので、PR の head で探すだけでは見つからない（2026-12-01 に28本が残った）。
set -euo pipefail

OWNER=${OWNER:-satou-aaaaa}
CHECKS='QA|CodeQL|UI check|Secret scan|Link check|Lighthouse|Setup check|Auto merge|CI failure issue'
cmd=${1:?list|cancel|resume}
list=${2:?REPOS_FILE}
since=${3:?SINCE}
per=${4:-10}

is_check() { [[ "|$CHECKS|" == *"|$1|"* ]]; }

runs() { # repo → id<TAB>name<TAB>status<TAB>event<TAB>created
  local st
  for st in queued in_progress waiting pending requested; do
    gh api "repos/$OWNER/$1/actions/runs?status=$st&per_page=100" \
      --jq '.workflow_runs[]|[.id,.name,.status,.event,.created_at]|@tsv'
  done | sort -u
}

case "$cmd" in
  list|cancel)
    while read -r repo; do
      [ -n "$repo" ] || continue
      runs "$repo" | while IFS=$'\t' read -r id name status event created; do
        if [ "$cmd" = cancel ] && is_check "$name" && [[ "$created" > "$since" ]]; then
          gh api -X POST "repos/$OWNER/$repo/actions/runs/$id/cancel" >/dev/null && echo -e "CANCEL\t$repo\t$name\t$status"
        else
          echo -e "KEEP\t$repo\t$name\t$status\t$event"
        fi
      done
    done < "$list"
    ;;
  resume)
    mapfile -t repos < <(grep -v '^$' "$list")
    for ((i = 0; i < ${#repos[@]}; i += per)); do
      for repo in "${repos[@]:i:per}"; do
        # PR の検査は、同じコミット・同じ名前でいちばん新しい run が取り消しなら流し直す。
        # workflow_run の Auto merge は、どれも main の同じコミットで動くので、取り消しを全部流し直す（PR ごとに1本）。
        gh api "repos/$OWNER/$repo/actions/runs?created=>$since&per_page=100" \
          --jq '.workflow_runs|((map(select(.event!="workflow_run"))|group_by([.name,.head_sha])|map(max_by(.run_number))) + map(select(.event=="workflow_run")))[]|select(.conclusion=="cancelled")|[.id,.name]|@tsv' |
          while IFS=$'\t' read -r id name; do
            is_check "$name" || continue
            [ "$name" = "CI failure issue" ] && continue
            gh api -X POST "repos/$OWNER/$repo/actions/runs/$id/rerun" >/dev/null 2>&1 &&
              echo -e "RERUN\t$repo\t$name" || echo -e "FAIL\t$repo\t$name"
          done
      done
      # この組が終わるまで次を流さない（最長30分）
      for _ in $(seq 60); do
        busy=0
        for repo in "${repos[@]:i:per}"; do
          n=$(gh api "repos/$OWNER/$repo/actions/runs?status=in_progress&per_page=1" --jq .total_count)
          q=$(gh api "repos/$OWNER/$repo/actions/runs?status=queued&per_page=1" --jq .total_count)
          busy=$((busy + n + q))
        done
        [ "$busy" -eq 0 ] && break
        sleep 30
      done
    done
    ;;
  *) echo "list|cancel|resume" >&2; exit 2 ;;
esac
