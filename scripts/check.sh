#!/usr/bin/env bash
# push する前の確認を1コマンドで行う（CI の Lint と同じ中身）。先に bash scripts/setup.sh を1回。
set -euo pipefail
cd "$(dirname "$0")/.."
# フック（pre-push）から呼ばれても、自己テストの git が一時 repo だけを触るよう、リポジトリを指す GIT_* を外す（incidents/2026-12-25-prepush-git-env-leak.md）
for v in $(git rev-parse --local-env-vars 2>/dev/null); do unset "$v"; done
# 道具は scripts/setup.sh が .tools/bin に入れた版を使う（CI の Lint と同じ版）
export PATH="$PWD/.tools/bin:$PATH"
# shellcheck が無いと actionlint は run: を調べず、手元だけ通って CI で落ちる（shared-workflows #83）
command -v actionlint >/dev/null && command -v shellcheck >/dev/null || { echo "✗ actionlint と shellcheck が要る（先に bash scripts/setup.sh）" >&2; exit 1; }
actionlint .github/workflows/*.yml
(cd template && actionlint .github/workflows/*.yml)
if command -v uvx >/dev/null; then z=(uvx zizmor==1.31.1); else z=(pipx run zizmor==1.31.1); fi
"${z[@]}" --offline --config zizmor.yml --min-severity medium .github/workflows template/.github/workflows
bash scripts/check-semgrep.sh
node scripts/check-bootstrap.mjs
node scripts/check-routines.mjs
node scripts/check-incidents.mjs
node scripts/check-capture.mjs
node scripts/check-repo-lists.mjs
node scripts/check-issue-forms.mjs
node scripts/check-feedback-route.mjs
node scripts/check-transfer.mjs
node scripts/check-store.mjs
node scripts/check-store-legacy.mjs
node scripts/check-core.mjs
node scripts/check-parts.mjs
node scripts/check-kiroku.mjs
node scripts/check-inline-blocks.mjs
node scripts/check-upload-artifact.mjs --self-test
node scripts/check-upload-artifact.mjs
node scripts/check-release-download.mjs --self-test
node scripts/check-release-download.mjs
node scripts/check-sparse-imports.mjs --self-test
node scripts/check-sparse-imports.mjs
node scripts/check-exit-codes.mjs --self-test
node scripts/check-exit-codes.mjs
node template/qa/depth-check.mjs template/depth.js
node scripts/check-template-watch.mjs
node scripts/check-sw-check.mjs
node scripts/check-coderabbit-copies.mjs
node scripts/check-template-triggers.mjs
node scripts/check-game-patterns.mjs
node scripts/game-ja.mjs --self-test
node scripts/check-copy-leftovers.mjs --self-test
node scripts/game-fun.mjs --self-test
node scripts/check-link-text.mjs
bash scripts/check-link-check-judge.sh
bash scripts/check-post-deploy-judge.sh
bash scripts/check-ci-failure-transient.sh
bash scripts/check-automerge-settled.sh
bash scripts/check-create-repo-topic.sh
bash scripts/check-site-watch-pages.sh
node scripts/check-budgets.mjs
node scripts/check-gh-api.mjs
node scripts/check-ci-load.mjs
node scripts/ci-failure-sweep.mjs --self-test
node scripts/research-weekly.mjs --self-test
node scripts/actions-usage.mjs --self-test
node scripts/health-watch.mjs --self-test
node scripts/service-backlog.mjs --self-test
node scripts/check-service-daily.mjs
bash ci-selfhost/runner-guard.sh --self-test
if command -v pwsh >/dev/null 2>&1; then pwsh -NoProfile -File ci-selfhost/space-preflight.ps1 -SelfTest; elif command -v powershell >/dev/null 2>&1; then powershell -NoProfile -ExecutionPolicy Bypass -File ci-selfhost/space-preflight.ps1 -SelfTest; fi
node scripts/ci-errors.mjs --self-test
node scripts/fit-body.mjs
node scripts/check-game-wip.mjs
node scripts/check-research-next.mjs
node scripts/freshness.mjs --self-test
node scripts/claude-news.mjs --self-test
node scripts/freshness.mjs --lint
node scripts/design-doc.mjs --self-test
node scripts/dev-quality.mjs --self-test
node scripts/pr-merge.mjs --self-test
node scripts/ci-queue.mjs --self-test
node scripts/dora-keys.mjs --self-test
node scripts/refactor-scan.mjs --self-test
node scripts/red-first.mjs --self-test
node scripts/design-doc.mjs check .
bash scripts/check-prepush-git-env.sh
# Issue の重なりを見るのに検索（--search）を使わない。索引が遅れて、閉じた・作ったばかりの Issue を取りちがえる（incidents/2026-11-05-ci-time-report-missing-repos.md）
if grep -rn 'gh issue list.*-[-]search' .github/workflows template/.github/workflows; then echo "✗ Issue の一覧で検索の索引を使わない（--json と --jq で題を見る）" >&2; exit 1; fi
# apt の取り置きを dpkg -i で入れるときは --auto-deconfigure を付ける。名前の順に入れるので、新しい -data が入れ済みの古い本体を Breaks で断り、
# 半端な状態で apt まで止まる（incidents/2026-11-27-qa-apt-keep-breaks-order.md）
if grep -rnE 'sudo[[:space:]]+dpkg[[:space:]]+-i[[:space:]]' .github/workflows template/.github/workflows | grep -v -- '--auto-deconfigure'; then echo "✗ dpkg -i には --auto-deconfigure を付ける（取り置きの .deb の入れる順で止まらないように）" >&2; exit 1; fi
bash scripts/check-setup-template.sh
bash scripts/check-put-secrets.sh
node scripts/check-setup-service.mjs
echo "✓ 確認が通った"
