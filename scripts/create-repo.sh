#!/usr/bin/env bash
# Actions「Create repo」を起こし、自分の実行（題が「Create repo: <名前>」で、起こした時刻より後のもの）の結果まで待って知らせる。
# 使い方: bash scripts/create-repo.sh <名前> <題材の Issue 番号> <題材の言葉> <説明> [private]
# 並行でほかのスレッドも作成を起こすので、「いちばん新しい実行」を自分のものと思わない（incidents/2026-12-09-create-repo-read-other-run.md）。
set -euo pipefail
name=${1:?名前}; claim=${2:?Issue 番号}; topic=${3:?題材の言葉}; desc=${4:-}; private=${5:-}
repo=satou-aaaaa/shared-workflows
since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
args=(-f ref=main -f "inputs[name]=$name" -f "inputs[claim]=$claim" -f "inputs[topic]=$topic" -f "inputs[description]=$desc")
[ "$private" = private ] && args+=(-F "inputs[private]=true")
gh api -X POST "repos/$repo/actions/workflows/create-repo.yml/dispatches" "${args[@]}"
for _ in $(seq 1 40); do
  sleep 10
  run=$(gh api "repos/$repo/actions/workflows/create-repo.yml/runs?per_page=20" \
    --jq "[.workflow_runs[] | select(.display_title == \"Create repo: $name\" and .created_at >= \"$since\")][-1] | select(.) | [.id, .status, (.conclusion // \"\")] | @tsv")
  [ -z "$run" ] && continue
  IFS=$'\t' read -r id status conclusion <<<"$run"
  [ "$status" != completed ] && continue
  echo "Create repo: $name → $conclusion（https://github.com/$repo/actions/runs/$id）"
  if [ "$conclusion" != success ]; then
    gh api "repos/$repo/actions/runs/$id/jobs" --jq '.jobs[].steps[] | select(.conclusion == "failure") | "失敗した手順: " + .name'
    exit 1
  fi
  exit 0
done
echo "::error::10分待っても自分の実行（Create repo: $name）が終わらない" >&2
exit 1
