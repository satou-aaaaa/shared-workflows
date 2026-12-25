#!/usr/bin/env bash
# 再発の検査（incidents/2026-12-25-prepush-git-env-leak.md）：
# GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE が残ったまま（pre-push フックの中と同じ）git を使う自己テストを回しても、
# 作業ツリー・コミット・設定が変わらないことを、使い捨ての repo で確かめる。実際の pre-push フックも一度通す。
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
fail() { echo "✗ check-prepush-git-env: $1" >&2; exit 1; }

# 使い捨ての「作業中の repo」（ここが変わったら失敗）。scripts/・.githooks/ の写しを入れる
repo="$tmp/work"; mkdir -p "$repo"
git -C "$repo" init -q -b main
git -C "$repo" config user.email real@example.invalid; git -C "$repo" config user.name real
mkdir -p "$repo/docs/decisions" "$repo/src"
echo adr > "$repo/docs/decisions/0001-keep.md"; echo x > "$repo/src/a.js"
git -C "$repo" add -A; git -C "$repo" commit -qm base
snap() { { git -C "$repo" rev-parse HEAD; git -C "$repo" status --porcelain; git -C "$repo" config --list --local | sort; ls -R "$repo" | grep -v '^$' | sort; } | sha256sum; }
before="$(snap)"

# 1) フックの中と同じ環境で、git を使う自己テストを回す（node 側が環境変数を外せているか）
for t in red-first dev-quality design-doc; do
  ( cd "$tmp" && GIT_DIR="$repo/.git" GIT_WORK_TREE="$repo" GIT_INDEX_FILE="$repo/.git/index" GIT_PREFIX= \
      node "$root/scripts/$t.mjs" --self-test >"$tmp/$t.log" 2>&1 ) || { tail -5 "$tmp/$t.log" >&2; fail "$t の自己テストが、GIT_* が残った環境で落ちた"; }
  [ "$(snap)" = "$before" ] || fail "$t の自己テストが GIT_* 経由で作業中の repo（コミット・作業ツリー・設定）を変えた"
done

# 2) 実際の pre-push フックを、check.sh の代わりの印だけ付けた写しで通し、中で見える GIT_* が空になることを確かめる
hookrepo="$tmp/hook"; mkdir -p "$hookrepo/scripts" "$hookrepo/.githooks"
git -C "$hookrepo" init -q -b main; git -C "$hookrepo" config user.email h@example.invalid; git -C "$hookrepo" config user.name h
cp "$root/.githooks/pre-push" "$hookrepo/.githooks/pre-push"
cat > "$hookrepo/scripts/check.sh" <<'EOS'
#!/usr/bin/env bash
for v in $(git rev-parse --local-env-vars); do [ -z "${!v+x}" ] || { echo "LEAK $v"; exit 1; }; done
echo clean
EOS
git -C "$hookrepo" add -A; git -C "$hookrepo" commit -qm h
( cd "$hookrepo" && GIT_DIR="$hookrepo/.git" GIT_WORK_TREE="$hookrepo" GIT_INDEX_FILE="$hookrepo/.git/index" PREPUSH_VERBOSE=1 bash .githooks/pre-push ) >"$tmp/hook.log" 2>&1 \
  || { cat "$tmp/hook.log" >&2; fail "pre-push が GIT_* を外さずに check.sh を呼んだ"; }
echo "✓ check-prepush-git-env: GIT_* が残った環境でも、自己テストとフックは作業中の repo を変えない"
