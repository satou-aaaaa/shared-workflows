#!/usr/bin/env node
// setup-service.mjs / setup-service.sh を、偽の Cloudflare・Resend・Stripe（この中の HTTP サーバー）と偽の gh・npx で確かめる。
// 見ること：鍵の値が画面・引数に出ない／値が標準入力でそのまま届く／2回目は何も作らない／一時トークンを消す／権限は Deploy に要る2つだけ。
// 独自ドメイン：Deploy 用トークンにそのゾーンだけの権限を足す／Webhook を新しい宛先へ移し、前の workers.dev の宛先を止める。
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fail = (m) => { console.error(`✗ check-setup-service: ${m}`); process.exit(1); };
const dir = mkdtempSync(join(tmpdir(), 'setup-svc-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const ACCOUNT = 'a'.repeat(32);
const PARENT = { CF_TOKEN_MAKER: 'cf_MAKER_DO_NOT_SHOW_1', CLOUDFLARE_ACCOUNT_ID: ACCOUNT, RESEND_FULL_KEY: 're_FULL_DO_NOT_SHOW_2', STRIPE_SETUP_KEY: 'sk_test_SETUP_DO_NOT_SHOW_3', STRIPE_WORKER_KEY: 'rk_test_WORKER_DO_NOT_SHOW_4' };
let seq = 0;
const issued = []; // サーバーが出した秘密の値
const make = (p) => { const v = `${p}_ISSUED_${++seq}_DO_NOT_SHOW`; issued.push(v); return v; };
const st = { widgets: [], tokens: [], d1: [], resendKeys: [], products: [], prices: [], hooks: [], worker: {}, puts: 0 };
const ZONE = 'z'.repeat(32);

const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    const p = u.pathname; const auth = req.headers.authorization || '';
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const ok = (result) => send(200, { success: true, errors: [], result });
    const json = () => (body ? JSON.parse(body) : {});
    const form = () => Object.fromEntries(new URLSearchParams(body));
    // 偽 wrangler が値を置く口
    if (p === '/__worker') { st.worker[u.searchParams.get('name')] = body; return send(200, {}); }
    if (p.startsWith('/cf/')) {
      const cp = p.slice(3);
      const isMaker = auth === `Bearer ${PARENT.CF_TOKEN_MAKER}`;
      const tmp = st.tokens.find((t) => t.name.endsWith('-tmp') && !t.deleted && auth === `Bearer ${t.value}`);
      if (cp === `/accounts/${ACCOUNT}/tokens/permission_groups` && isMaker) return ok([{ id: 'g-ws', name: 'Workers Scripts Write' }, { id: 'g-d1', name: 'D1 Write' }, { id: 'g-dns', name: 'DNS Write' }, { id: 'g-zr', name: 'Zone Read' }, { id: 'g-wr', name: 'Workers Routes Write' }, { id: 'g-ts', name: 'Turnstile Sites Write' }, { id: 'g-aa', name: 'Account Analytics Read' }, { id: 'g-d1r', name: 'D1 Read' }, { id: 'g-dnsr', name: 'DNS Read' }]);
      if (cp === `/accounts/${ACCOUNT}/tokens` && req.method === 'GET' && isMaker) return ok(st.tokens.filter((t) => !t.deleted).map(({ value, ...t }) => ({ status: 'active', ...t })));
      if (cp.startsWith(`/accounts/${ACCOUNT}/tokens/`) && req.method === 'PUT' && isMaker) {
        const t = st.tokens.find((x) => x.id === cp.split('/').pop() && !x.deleted); if (!t) return send(404, { success: false, errors: [{ code: 1, message: 'no token' }] });
        Object.assign(t, json()); st.puts++; return ok({ id: t.id });
      }
      if (cp === `/accounts/${ACCOUNT}/tokens` && req.method === 'POST' && isMaker) {
        const t = { id: `tok${seq}`, ...json(), value: make('cftoken') }; st.tokens.push(t); return ok({ id: t.id, value: t.value });
      }
      if (cp.startsWith(`/accounts/${ACCOUNT}/tokens/`) && req.method === 'DELETE' && isMaker) {
        const t = st.tokens.find((x) => x.id === cp.split('/').pop()); if (t) t.deleted = true; return ok({});
      }
      // 作ったばかりの一時トークンは2回まで通らない（Cloudflare の反映待ちのまね）
      if (tmp && (tmp.uses = (tmp.uses || 0) + 1) <= 2) return send(403, { success: false, errors: [{ code: 10000, message: 'Authentication error' }] });
      if (cp === `/accounts/${ACCOUNT}/tokens/verify` && tmp) return ok({ id: tmp.id, status: 'active' });
      if (!tmp) return send(403, { success: false, errors: [{ code: 10000, message: 'Authentication error' }] });
      if (cp === `/accounts/${ACCOUNT}/d1/database` && u.searchParams.get('per_page')) return ok([]);
      if (cp.startsWith(`/accounts/${ACCOUNT}/challenges/widgets`)) {
        if (!tmp.policies.some((x) => x.permission_groups.some((g) => g.id === 'g-ts'))) return send(403, { success: false, errors: [{ code: 10000, message: 'no turnstile permission' }] });
        if (req.method === 'POST') { const w = { ...json(), sitekey: `0x4AAAA${seq++}`, secret: make('tsecret') }; st.widgets.push(w); return ok(w); }
        const key = cp.split('/widgets')[1].slice(1);
        if (key) return ok(st.widgets.find((w) => w.sitekey === key));
        return ok(st.widgets.map(({ secret, ...w }) => w));
      }
      if (cp === '/zones') {
        const canRead = tmp.policies.some((x) => x.permission_groups.some((g) => g.id === 'g-zr') && x.resources[`com.cloudflare.api.account.${ACCOUNT}`]?.['com.cloudflare.api.account.zone.*']);
        if (!canRead) return send(403, { success: false, errors: [{ code: 9109, message: 'Unauthorized to access requested resource' }] });
        return ok(u.searchParams.get('name') === 'coedoworks.com' ? [{ id: ZONE, name: 'coedoworks.com', status: 'active' }] : []);
      }
      if (cp === `/accounts/${ACCOUNT}/workers/subdomain`) return ok({ subdomain: 'example' });
      if (cp === `/accounts/${ACCOUNT}/d1/database` && req.method === 'GET') return ok(st.d1.filter((d) => d.name === u.searchParams.get('name')));
      if (cp === `/accounts/${ACCOUNT}/d1/database` && req.method === 'POST') { const d = { name: json().name, uuid: `d1-uuid-${seq++}` }; st.d1.push(d); return ok(d); }
      if (cp === `/accounts/${ACCOUNT}/workers/scripts/svc/secrets`) {
        if (!Object.keys(st.worker).length) return send(404, { success: false, errors: [{ code: 10007, message: 'This Worker does not exist' }] });
        return ok(Object.keys(st.worker).map((name) => ({ name, type: 'secret_text' })));
      }
      return send(404, { success: false, errors: [{ code: 7003, message: `no route ${cp}` }] });
    }
    if (p.startsWith('/resend/')) {
      if (auth !== `Bearer ${PARENT.RESEND_FULL_KEY}`) return send(401, { message: 'bad key' });
      if (p === '/resend/domains') return send(200, { data: [{ id: 'dom-1', name: 'send.coedoworks.com' }] });
      if (p === '/resend/api-keys') { const k = { ...json(), token: make('re') }; st.resendKeys.push(k); return send(200, { id: 'k1', token: k.token }); }
    }
    if (p.startsWith('/stripe/')) {
      if (auth !== `Bearer ${PARENT.STRIPE_SETUP_KEY}` || !req.headers['stripe-version']) return send(401, { error: { message: 'bad key' } });
      const sp = p.slice(7);
      if (sp === '/prices' && req.method === 'GET') return send(200, { data: st.prices.filter((x) => x.lookup_key === u.searchParams.get('lookup_keys[]')) });
      if (sp === '/products') { const x = { id: `prod_${seq++}`, ...form() }; st.products.push(x); return send(200, x); }
      if (sp === '/prices') { const x = { id: `price_${seq++}`, livemode: false, ...form() }; st.prices.push(x); return send(200, x); }
      if (sp === '/webhook_endpoints' && req.method === 'GET') return send(200, { data: st.hooks.map(({ secret, ...h }) => ({ status: 'enabled', ...h })) });
      if (sp.startsWith('/webhook_endpoints/')) { const h = st.hooks.find((x) => x.id === sp.split('/').pop()); if (form().disabled === 'true') h.status = 'disabled'; return send(200, h); }
      if (sp === '/webhook_endpoints') { const h = { id: `we_${seq++}`, ...form(), secret: make('whsec') }; st.hooks.push(h); return send(200, h); }
    }
    send(404, { error: { message: `no route ${p}` } });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// 偽の gh と npx（引数を args に書く・秘密は gh-secrets.json と偽サーバーへ）
const bin = join(dir, 'bin');
const ghState = join(dir, 'gh-secrets.json');
writeFileSync(ghState, '{}');
const wranglerFile = join(dir, 'wrangler.jsonc');
const setWrangler = (extra) => writeFileSync(wranglerFile, `{ "name": "svc", ${extra} "d1_databases": [{ "database_name": "svc", "database_id": "00000000-0000-0000-0000-000000000000" }], "vars": { "APP_URL": "${extra ? 'https://svc.coedoworks.com' : 'https://svc.example.workers.dev'}" } }`);
setWrangler('');
const fake = {
  gh: `
const fs = require('fs'); const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(join(dir, 'args'))}, 'gh ' + a.join(' ') + '\\n');
const s = JSON.parse(fs.readFileSync(${JSON.stringify(ghState)}, 'utf8'));
if (a[0] === 'api' && a[1].includes('/contents/')) process.stdout.write(fs.readFileSync(${JSON.stringify(wranglerFile)}, 'utf8'));
else if (a[0] === 'api') {}
else if (a[0] === 'secret' && a[1] === 'list') { const e = a[a.indexOf('-e') + 1]; const p = e === 'production' ? '' : e + ':'; process.stdout.write(JSON.stringify(Object.keys(s).filter((k) => (p ? k.startsWith(p) : !k.includes(':'))).map((k) => ({ name: k.slice(p.length) })))); }
else if (a[0] === 'secret' && a[1] === 'set') { const e = a.includes('-e') ? a[a.indexOf('-e') + 1] : 'repo'; s[(e === 'production' ? '' : e + ':') + a[2]] = fs.readFileSync(0, 'utf8'); fs.writeFileSync(${JSON.stringify(ghState)}, JSON.stringify(s)); }
else process.exit(3);`,
  npx: `
const fs = require('fs'); const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(join(dir, 'args'))}, 'npx ' + a.join(' ') + '\\n');
const i = a.indexOf('put'); const name = a[i + 1]; const v = fs.readFileSync(0, 'utf8');
if (!process.env.CLOUDFLARE_API_TOKEN) process.exit(4);
fetch(${JSON.stringify(base)} + '/__worker?name=' + name, { method: 'POST', body: v }).then(() => {}, () => process.exit(5));`,
};
(await import('node:fs')).mkdirSync(bin);
for (const [n, code] of Object.entries(fake)) { writeFileSync(join(bin, n), `#!/usr/bin/env node\n${code}\n`); chmodSync(join(bin, n), 0o755); }

const env = (extra = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CF_|CLOUDFLARE_|RESEND_|STRIPE_|GITHUB_)/.test(k))),
  PATH: `${bin}:${process.env.PATH}`, CF_PROPAGATION_WAIT_MS: '10', CF_API_BASE: `${base}/cf`, RESEND_API_BASE: `${base}/resend`, STRIPE_API_BASE: `${base}/stripe`, ...extra,
});
const runIt = (cmd, args, e, input = '') => new Promise((r) => {
  const c = spawn(cmd, args, { env: e, cwd: root });
  let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('close', (code) => r({ code, out })); c.stdin.end(input);
});
const allSecrets = () => [...Object.values(PARENT), ...issued];
const noLeak = (out, where) => {
  const args = existsSync(join(dir, 'args')) ? readFileSync(join(dir, 'args'), 'utf8') : '';
  for (const v of allSecrets()) { if (out.includes(v)) fail(`${where}: 値が画面に出た`); if (args.includes(v)) fail(`${where}: 値がコマンドの引数に出た`); }
};
const ARGS = ['scripts/setup-service.mjs', 'svc', '--plan', 'flat:サービス 1社:1980', '--admin-token'];

// 1回目：全部作る
const r1 = await runIt('node', ARGS, env(PARENT));
if (r1.code !== 0) fail(`1回目が失敗: ${r1.out}`);
noLeak(r1.out, '1回目');
const ghs = JSON.parse(readFileSync(ghState, 'utf8'));
const deploy = st.tokens.find((t) => t.name === 'svc-deploy');
if (!deploy) fail('Deploy 用トークンを作っていない');
if (ghs.CLOUDFLARE_API_TOKEN !== deploy.value) fail('CLOUDFLARE_API_TOKEN が標準入力でそのまま届いていない');
if (ghs.CLOUDFLARE_ACCOUNT_ID !== ACCOUNT) fail('CLOUDFLARE_ACCOUNT_ID が届いていない');
if (!/^[A-Za-z0-9_-]{48}$/.test(ghs.ADMIN_TOKEN || '')) fail('ADMIN_TOKEN が48字でない');
const perms = JSON.stringify(deploy.policies.map((x) => x.permission_groups.map((g) => g.id)));
if (perms !== '[["g-ws","g-d1"]]') fail(`Deploy 用トークンの権限が2つだけでない: ${perms}`);
if (deploy.expires_on) fail('Deploy 用トークンに期限が付いた（切れると Deploy が止まる）');
const tmp = st.tokens.find((t) => t.name === 'svc-tmp' || t.name === 'setup-svc-tmp');
if (!tmp?.deleted || !tmp.expires_on) fail('一時トークンに期限が無いか、最後に消していない');
if (st.worker.RESEND_API_KEY !== st.resendKeys[0]?.token) fail('RESEND_API_KEY が Worker に届いていない');
if (st.resendKeys[0].permission !== 'sending_access' || st.resendKeys[0].domain_id !== 'dom-1') fail('Resend の鍵が送信だけ・ドメイン限りになっていない');
if (st.worker.STRIPE_WEBHOOK_SECRET !== st.hooks[0]?.secret) fail('Webhook の秘密が Worker に届いていない');
if (st.worker.STRIPE_SECRET_KEY !== PARENT.STRIPE_WORKER_KEY) fail('STRIPE_SECRET_KEY が Worker に届いていない');
if (st.hooks[0].url !== 'https://svc.example.workers.dev/api/stripe/webhook' || !st.hooks[0]['enabled_events[3]']) fail('Webhook の宛先か知らせが違う');
if (st.prices[0].unit_amount !== '1980' || st.prices[0].currency !== 'jpy' || st.prices[0]['recurring[interval]'] !== 'month' || st.prices[0].lookup_key !== 'svc-flat') fail('価格の中身が違う');
if (!r1.out.includes(`STRIPE_PRICE_FLAT = ${st.prices[0].id}`)) fail('価格 ID を表示していない');
if (!r1.out.includes(st.d1[0].uuid)) fail('D1 の ID を表示していない');
if (!r1.out.includes('/api/auth/google/callback')) fail('Google のリダイレクト URI を表示していない');
if (!r1.out.includes('workers.dev のまま')) fail('有料サービスが workers.dev のままなのに知らせていない');
if (st.tokens.find((t) => t.name === 'setup-svc-tmp').policies.length !== 1) fail('独自ドメインが無いのに一時トークンにゾーンの権限を付けた');

// 2回目：何も新しく作らない（一時トークンだけ）
const before = { tokens: st.tokens.length, d1: st.d1.length, keys: st.resendKeys.length, prices: st.prices.length, hooks: st.hooks.length };
const r2 = await runIt('node', ARGS, env(PARENT));
if (r2.code !== 0) fail(`2回目が失敗: ${r2.out}`);
noLeak(r2.out, '2回目');
if (st.tokens.length !== before.tokens + 1 || st.d1.length !== before.d1 || st.resendKeys.length !== before.keys || st.prices.length !== before.prices || st.hooks.length !== before.hooks) fail('2回目に二重に作った');
if (st.tokens.some((t) => t.name.endsWith('-tmp') && !t.deleted)) fail('2回目の一時トークンを消していない');
if (!r2.out.includes('↷')) fail('2回目に「もうある」を出していない');
// 値段の無い自社用の画面（帳簿など）でも、workers.dev のままなら知らせる（incidents/2026-12-09-books-on-workers-dev.md）
const rNoPlan = await runIt("node", ["scripts/setup-service.mjs", "svc"], env(PARENT));
if (rNoPlan.code !== 0) fail(`値段なしの回が失敗: ${rNoPlan.out}`);
if (!rNoPlan.out.includes("workers.dev のまま")) fail("値段の無いサービスが workers.dev のままなのに知らせていない");

// 独自ドメイン：wrangler.jsonc に routes の custom_domain を入れて APP_URL を変えたあと
setWrangler('"routes": [{ "pattern": "svc.coedoworks.com", "custom_domain": true }],');
const oldHook = st.hooks[0]; const deployValue = deploy.value;
const r9 = await runIt('node', ARGS, env(PARENT));
if (r9.code !== 0) fail(`独自ドメインの回が失敗: ${r9.out}`);
noLeak(r9.out, '独自ドメインの回');
const dep2 = st.tokens.find((t) => t.name === 'svc-deploy' && !t.deleted);
if (dep2.value !== deployValue || JSON.parse(readFileSync(ghState, 'utf8')).CLOUDFLARE_API_TOKEN !== deployValue) fail('権限を足すだけのはずが、Deploy 用トークンが変わった');
const zp = dep2.policies.find((x) => x.resources[`com.cloudflare.api.account.zone.${ZONE}`]);
if (!zp || JSON.stringify(zp.permission_groups.map((g) => g.id)) !== '["g-zr","g-wr"]' || dep2.policies.length !== 2) fail(`Deploy 用トークンに、そのゾーンだけの Zone Read と Workers Routes Write が付いていない: ${JSON.stringify(dep2.policies)}`);
const newHook = st.hooks.find((h) => h.url === 'https://svc.coedoworks.com/api/stripe/webhook');
if (!newHook || st.worker.STRIPE_WEBHOOK_SECRET !== newHook.secret) fail('Webhook を新しい宛先に作って秘密を入れ替えていない');
if (oldHook.status !== 'disabled') fail('前の workers.dev の Webhook を止めていない');
if (r9.out.includes('workers.dev のまま')) fail('独自ドメインにしたのに workers.dev の知らせを出した');
// 付け替えの後片付け（incidents/2026-12-09-old-url-after-move.md）：Google の古いリダイレクト URI を消す・古いアドレス探しを出す
for (const want of ['https://svc.coedoworks.com/api/auth/google/callback', 'https://svc.example.workers.dev/api/auth/google/callback', 'git grep -n "svc.example.workers.dev"', 'メモリ', 'パスキー']) {
  if (!r9.out.includes(want)) fail(`付け替えの確かめに「${want}」が無い: ${r9.out}`);
}
if (r1.out.includes('付け替えの確かめ')) fail('独自ドメインでない回に付け替えの確かめを出した');
const puts = st.puts; const hooksN = st.hooks.length;
const r10 = await runIt('node', ARGS, env(PARENT));
if (r10.code !== 0 || st.puts !== puts || st.hooks.length !== hooksN) fail(`独自ドメインの2回目に何か変えた: ${r10.out}`);
// 作り直し：新しいトークンを入れ、前のを消す
const r11 = await runIt('node', [...ARGS, '--rotate-deploy-token'], env(PARENT));
if (r11.code !== 0) fail(`--rotate-deploy-token が失敗: ${r11.out}`);
noLeak(r11.out, '作り直し');
const dep3 = st.tokens.filter((t) => t.name === 'svc-deploy' && !t.deleted);
if (dep3.length !== 1 || dep3[0].value === deployValue || JSON.parse(readFileSync(ghState, 'utf8')).CLOUDFLARE_API_TOKEN !== dep3[0].value) fail('作り直しで、新しいトークンだけが残って GitHub に入っていない');
// 組織の鍵で相手のアカウントの指定が無ければ Stripe を飛ばす（止まらない）
const r13 = await runIt('node', ARGS, env({ ...PARENT, STRIPE_SETUP_KEY: 'sk_org_ORG_DO_NOT_SHOW_5' }));
if (r13.code !== 0 || !r13.out.includes('stripe_account')) fail(`組織の鍵で相手が無いときに Stripe を飛ばさなかった: ${r13.out}`);
const r12 = await runIt('node', [...ARGS, '--domain', 'bad'], env(PARENT));
if (r12.code === 0) fail('--domain にサブドメインでないものを受けた');
// Turnstile：ウィジェットを作り、秘密は Worker へ・サイトキーは表示。2回目は作らない。Worker に秘密が無ければ詳細から取り直す
const r15 = await runIt('node', [...ARGS, '--turnstile', 'coedoworks.com'], env(PARENT));
if (r15.code !== 0) fail(`--turnstile が失敗: ${r15.out}`);
noLeak(r15.out, 'Turnstile');
if (st.widgets.length !== 1 || st.widgets[0].mode !== 'managed' || JSON.stringify(st.widgets[0].domains) !== '["coedoworks.com"]') fail('Turnstile のウィジェットの中身が違う');
if (st.worker.TURNSTILE_SECRET_KEY !== st.widgets[0].secret) fail('TURNSTILE_SECRET_KEY が Worker に届いていない');
if (!r15.out.includes(`TURNSTILE_SITE_KEY = ${st.widgets[0].sitekey}`)) fail('サイトキーを表示していない');
delete st.worker.TURNSTILE_SECRET_KEY;
const r16 = await runIt('node', [...ARGS, '--turnstile', 'coedoworks.com'], env(PARENT));
if (r16.code !== 0 || st.widgets.length !== 1 || st.worker.TURNSTILE_SECRET_KEY !== st.widgets[0].secret) fail(`Turnstile の2回目に二重に作ったか、秘密を入れ直していない: ${r16.out}`);
noLeak(r16.out, 'Turnstile 2回目');
if (st.tokens.find((t) => t.name === 'svc-deploy' && !t.deleted).policies.some((x) => x.permission_groups.some((g) => g.id === 'g-ts'))) fail('Deploy 用トークンに Turnstile の権限が付いた（一時トークンだけでよい）');

// --auth-key：32バイトの base64 を Worker と GitHub（控え）へ同じ値で。2回目は作り直さない
const ra17 = await runIt('node', [...ARGS, '--auth-key'], env(PARENT));
if (ra17.code !== 0) fail(`--auth-key が失敗: ${ra17.out}`);
const ak = st.worker.AUTH_ENC_KEY;
if (!ak || Buffer.from(ak, 'base64').length !== 32) fail('AUTH_ENC_KEY が32バイトの base64 でない');
if (JSON.parse(readFileSync(ghState, 'utf8')).AUTH_ENC_KEY !== ak) fail('AUTH_ENC_KEY の控えが GitHub に同じ値で入っていない');
if (ra17.out.includes(ak)) fail('AUTH_ENC_KEY の値が画面に出た');
const ra18 = await runIt('node', [...ARGS, '--auth-key'], env(PARENT));
if (ra18.code !== 0 || st.worker.AUTH_ENC_KEY !== ak || !ra18.out.includes('AUTH_ENC_KEY（Worker にもうある')) fail(`--auth-key の2回目に作り直した: ${ra18.out}`);
delete st.worker.AUTH_ENC_KEY;
const ra19 = await runIt('node', [...ARGS, '--auth-key'], env(PARENT));
if (ra19.code !== 0 || st.worker.AUTH_ENC_KEY || !ra19.out.includes('✋ AUTH_ENC_KEY')) fail(`GitHub に控えがあるのに新しく作った: ${ra19.out}`);
st.worker.AUTH_ENC_KEY = ak;
// --analytics-token：Account Analytics Read だけのアカウントのトークンを GitHub の CF_ANALYTICS_TOKEN へ。2回目は作り直して前のを消す
const ran1 = await runIt('node', [...ARGS, '--analytics-token'], env(PARENT));
if (ran1.code !== 0) fail(`--analytics-token が失敗: ${ran1.out}`);
noLeak(ran1.out, '見張り用トークン');
const an1 = st.tokens.filter((t) => t.name === 'svc-analytics' && !t.deleted);
if (an1.length !== 1 || JSON.stringify(an1[0].policies.map((x) => x.permission_groups.map((g) => g.id))) !== '[["g-aa"]]') fail('見張り用トークンが Account Analytics Read だけの1つでない');
if (JSON.parse(readFileSync(ghState, 'utf8')).CF_ANALYTICS_TOKEN !== an1[0].value) fail('CF_ANALYTICS_TOKEN が GitHub に届いていない');
const ran2 = await runIt('node', [...ARGS, '--analytics-token'], env(PARENT));
const an2 = st.tokens.filter((t) => t.name === 'svc-analytics' && !t.deleted);
if (ran2.code !== 0 || an2.length !== 1 || an2[0].value === an1[0].value) fail(`見張り用トークンの作り直しで前のを消していない: ${ran2.out}`);
// --backup-token：D1 Read と DNS Read だけの読み取り用トークンを、リポジトリの秘密 CF_BACKUP_API_TOKEN・CF_ACCOUNT_ID へ。2回目は作り直して前のを消す。wrangler.jsonc は読まない
const rb1 = await runIt('node', ['scripts/setup-service.mjs', 'svc', '--backup-token', '--repo', 'satou-aaaaa/ops-backup'], env(PARENT));
if (rb1.code !== 0) fail(`--backup-token が失敗: ${rb1.out}`);
noLeak(rb1.out, '--backup-token');
const bk1 = st.tokens.filter((t) => t.name === 'svc-backup' && !t.deleted);
if (bk1.length !== 1 || JSON.stringify(bk1[0].policies.map((x) => x.permission_groups.map((g) => g.id))) !== '[["g-d1r"],["g-zr","g-dnsr"]]') fail(`控え用トークンが読み取り専用の権限だけでない: ${JSON.stringify(bk1)}`);
const ghb = JSON.parse(readFileSync(ghState, 'utf8'));
if (ghb['repo:CF_BACKUP_API_TOKEN'] !== bk1[0].value || ghb['repo:CF_ACCOUNT_ID'] !== ACCOUNT) fail('控えの秘密がリポジトリの秘密に入っていない');
const rb2 = await runIt('node', ['scripts/setup-service.mjs', 'svc', '--backup-token', '--repo', 'satou-aaaaa/ops-backup'], env(PARENT));
const bk2 = st.tokens.filter((t) => t.name === 'svc-backup' && !t.deleted);
if (rb2.code !== 0 || bk2.length !== 1 || bk2[0].value === bk1[0].value) fail(`控え用トークンの作り直しで前のを消していない: ${rb2.out}`);
// --staging：検証専用アカウントの Deploy 用トークンを環境 staging に入れ、D1 <name>-stg を作るだけ（メール・Stripe・独自ドメインは触らない）
const sb = { keys: st.resendKeys.length, hooks: st.hooks.length, widgets: st.widgets.length };
const r17 = await runIt('node', ['scripts/setup-service.mjs', 'svc', '--staging'], env(PARENT));
if (r17.code !== 0) fail(`--staging が失敗: ${r17.out}`);
noLeak(r17.out, '--staging');
const sdep = st.tokens.find((t) => t.name === 'svc-staging-deploy' && !t.deleted);
const ghs2 = JSON.parse(readFileSync(ghState, 'utf8'));
if (!sdep || ghs2['staging:CLOUDFLARE_API_TOKEN'] !== sdep.value || ghs2['staging:CLOUDFLARE_ACCOUNT_ID'] !== ACCOUNT) fail('検証の Deploy 用トークンが環境 staging に入っていない');
if (JSON.stringify(sdep.policies.map((x) => x.permission_groups.map((g) => g.id))) !== '[["g-ws","g-d1"]]') fail(`検証の Deploy 用トークンに Deploy の2つ以外の権限が付いた: ${JSON.stringify(sdep.policies)}`);
if (!st.d1.some((d) => d.name === 'svc-stg')) fail('検証の D1 svc-stg を作っていない');
if (st.resendKeys.length !== sb.keys || st.hooks.length !== sb.hooks || st.widgets.length !== sb.widgets) fail('検証で Resend・Stripe・Turnstile を触った');
if (!r17.out.includes('env.staging の database_id')) fail('検証の D1 の ID の入れ場所を知らせていない');
const r18 = await runIt('node', ['scripts/setup-service.mjs', 'svc', '--staging'], env(PARENT));
if (r18.code !== 0 || st.tokens.filter((t) => t.name === 'svc-staging-deploy' && !t.deleted).length !== 1 || st.d1.filter((d) => d.name === 'svc-stg').length !== 1) fail(`--staging の2回目に二重に作った: ${r18.out}`);
const r19 = await runIt('node', ['scripts/setup-service.mjs', 'svc', '--staging', '--plan', 'flat:x:1'], env(PARENT));
if (r19.code === 0) fail('--staging に --plan を受けた');

// d1_databases の無い Worker には D1 を作らない
const d1n = st.d1.length;
writeFileSync(wranglerFile, '{ "name": "svc", "assets": { "directory": "./public" } }');
const r14 = await runIt('node', ['scripts/setup-service.mjs', 'nodb'], env(PARENT));
if (r14.code !== 0 || st.d1.length !== d1n) fail(`d1_databases が無いのに D1 を作った: ${r14.out}`);
setWrangler('');

// --config：リポジトリの中の別の wrangler.jsonc を読む・外を指す道は断る
const r7 = await runIt('node', [...ARGS, '--config', 'services/x/wrangler.jsonc'], env(PARENT));
if (r7.code !== 0 || !readFileSync(join(dir, 'args'), 'utf8').includes('contents/services/x/wrangler.jsonc')) fail(`--config の場所を読んでいない: ${r7.out}`);
const r8 = await runIt('node', [...ARGS, '--config', '../x/wrangler.jsonc'], env(PARENT));
if (r8.code === 0) fail('--config の .. を断らなかった');

// 親の鍵が無ければ何もしない・値を引数に書いたら断る
const r3 = await runIt('node', ARGS, env({ CLOUDFLARE_ACCOUNT_ID: ACCOUNT }));
if (r3.code === 0) fail('CF_TOKEN_MAKER が無いのに通った');
const r4 = await runIt('node', [...ARGS, PARENT.STRIPE_SETUP_KEY], env(PARENT));
if (r4.code === 0) fail('鍵の値を引数に書いたのに断らなかった');

// 入口の setup-service.sh：隠した入力欄で聞いた値を node に渡す（任意のものは Enter で飛ばす）
const n = st.tokens.length;
const r5 = await runIt('bash', ['scripts/setup-service.sh', 'svc', '--no-d1'], env(), `${PARENT.CF_TOKEN_MAKER}\r\n${ACCOUNT}\n\n\n\n`);
if (r5.code !== 0) fail(`setup-service.sh が失敗: ${r5.out}`);
noLeak(r5.out, 'setup-service.sh');
if (st.tokens.length !== n + 1) fail('setup-service.sh から親トークンが届いていない');
const r6 = await runIt('bash', ['scripts/setup-service.sh', 'svc'], env(), '\n');
if (r6.code === 0) fail('setup-service.sh が必須の鍵なしで通った');

server.close();
console.log('✓ setup-service は鍵を見せずに準備し、2回目は何も作らない');
