#!/usr/bin/env bash
# put-secrets.sh が「値を引数・画面・ログに出さず、標準入力だけで渡す」ことを、偽の gh / wrangler で確かめる。
set -euo pipefail
cd "$(dirname "$0")/.."
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir "$t/bin"
for c in gh npx; do
  cat > "$t/bin/$c" <<'FAKE'
#!/usr/bin/env bash
echo "$(basename "$0") $*" >> "$LOGDIR/args"
case "$*" in
  "auth status") exit 0 ;;
  *"secret set"*|*"secret put"*) n=$(ls "$LOGDIR" | grep -c '^in' || true); cat > "$LOGDIR/in$n" ;;
esac
FAKE
  chmod +x "$t/bin/$c"
done
export PATH="$t/bin:$PATH" LOGDIR="$t"
fail() { echo "✗ check-put-secrets: $*" >&2; exit 1; }

secret='sk_test_DO_NOT_SHOW_1234567890'
out=$(printf '%s\r\n' "$secret" | bash scripts/put-secrets.sh -R o/r A_TOKEN B_TOKEN=random 2>&1) || fail "動かない: $out"
grep -q "$secret" "$t/args" && fail "値が引数に出た"
grep -q "$secret" <<<"$out" && fail "値が画面に出た"
[[ $(cat "$t/in0") == "$secret" ]] || fail "値が標準入力でそのまま渡っていない（改行を落とせていない）"
[[ $(cat "$t/in1") =~ ^[A-Za-z0-9]{48}$ ]] || fail "random が48字の英数字でない"
grep -q "$(cat "$t/in1")" <<<"$out" && fail "random の値が画面に出た"
grep -q 'gh secret set A_TOKEN -R o/r -e production' "$t/args" || fail "gh の呼び方が違う"

# 値をコマンドに書いたら断る・空なら何も入れない
rm -f "$t"/in* "$t/args"
bash scripts/put-secrets.sh -R o/r "A_TOKEN=$secret" >/dev/null 2>&1 && fail "NAME=値 を断っていない"
printf '\n' | bash scripts/put-secrets.sh -R o/r A_TOKEN=random B_TOKEN >/dev/null 2>&1 && fail "空の値で止まらない"
ls "$t"/in* >/dev/null 2>&1 && fail "空で止めたのに先の値を入れた"

# Worker へ
printf '%s\n' "$secret" | WRANGLER="npx -y wrangler@4.171.0" bash scripts/put-secrets.sh -w my-worker STRIPE_WEBHOOK_SECRET >/dev/null 2>&1 || fail "Worker へ入れられない"
grep -q 'npx -y wrangler@4.171.0 secret put STRIPE_WEBHOOK_SECRET --name my-worker' "$t/args" || fail "wrangler の呼び方が違う"
grep -q "$secret" "$t/args" && fail "値が wrangler の引数に出た"
echo "✓ put-secrets.sh は値を標準入力だけで渡す"
