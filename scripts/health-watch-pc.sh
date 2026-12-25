#!/usr/bin/env bash
# PC（WSL）で回す、見張りの見張り。ふだんの見張りは Actions の health-watch.yml（公開リポジトリなので無料・非公開も読める）。
# ここは、それとは別の道（PC・gh のログイン）で次の3つをする。Actions が止まっても気づけるようにするため（SRE の「見張りを見張る」）。
# 1) 動いた印（health-ping.yml）を送る。Actions の見張りがこれを見て、PC が36時間止まれば Issue にする
# 2) Actions の見張り（health-watch.yml）が36時間止まっていないか見る（止まっていれば Issue「健全性の見張り（Actions の見張り）が止まっている」）
# 3) 2) で止まっていたときだけ、代わりに全リポジトリを自分で見て Issue「健全性の見張り（PC）」にする
# 前提: gh にログイン済み（Actions: Read と Issues: Write のある鍵）・node 22・このリポジトリの clone。
# 使い方: bash scripts/health-watch-pc.sh            （ふだんは watchdog.ps1 が6時間ごとに呼ぶ。routines/health-watch.md）
set -u
cd "$(dirname "$0")/.."
git pull --ff-only -q 2>/dev/null || echo "（git pull できなかった。今ある版で続ける）"
repo="satou-aaaaa/shared-workflows"
# 飛ばす理由があるときは、ログだけでなく Issue に出るよう、理由つきの印（成功の印にならない）を送って終わる。
# node が無くても送れるよう gh だけで起こす（gh も無ければ送れないので、ログに残して終わる）
skip() {
  echo "（見張りを飛ばした: $1）"
  if command -v gh >/dev/null 2>&1; then gh workflow run health-ping.yml -R "$repo" -f note="$1" || true; fi
  exit 0
}
command -v node >/dev/null 2>&1 || skip "node が無い"
command -v gh >/dev/null 2>&1 || skip "gh が無い"
gh auth status >/dev/null 2>&1 || skip "gh がログインしていない"
node scripts/health-watch.mjs --ping || echo "（印を送れなかった）"
node scripts/health-watch.mjs --gh --check-fresh health-watch.yml --issue "$repo"
case $? in
  0) ;;
  3) echo "Actions の見張りが止まっているので、代わりに見る"
     BUDGET_SEC=900 API_MAX=2500 node scripts/health-watch.mjs --gh --issue "$repo" --title "健全性の見張り（PC）" ;;
  *) echo "（Actions の見張りの確認に失敗）" ;;
esac
