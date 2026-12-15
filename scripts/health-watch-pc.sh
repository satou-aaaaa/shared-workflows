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
node scripts/health-watch.mjs --ping || echo "（印を送れなかった）"
node scripts/health-watch.mjs --gh --check-fresh health-watch.yml --issue "$repo"
case $? in
  0) ;;
  3) echo "Actions の見張りが止まっているので、代わりに見る"
     BUDGET_SEC=900 API_MAX=2500 node scripts/health-watch.mjs --gh --issue "$repo" --title "健全性の見張り（PC）" ;;
  *) echo "（Actions の見張りの確認に失敗）" ;;
esac
