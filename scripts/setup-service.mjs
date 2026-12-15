#!/usr/bin/env node
// 新しいサービス（Cloudflare Workers＋D1＋Resend＋Stripe の非公開 repo）を本番に出す準備を、まとめて行う。
// 何度動かしてもよい（済んだものは飛ばす）。鍵の値は画面・ログ・ファイル・コマンドの引数に出さない。
//
//   node scripts/setup-service.mjs <名前> [--repo satou-aaaaa/<名前>] [--plan <key>:<商品名>:<円> ...] [--admin-token]
//                                  [--mail-domain send.coedoworks.com] [--no-d1] [--config services/<名前>/wrangler.jsonc]
//                                  [--domain <名前>.coedoworks.com] [--rotate-deploy-token] [--turnstile coedoworks.com,…] [--staging] [--auth-key] [--analytics-token] [--backup-token]
// --staging：検証サイト（coedo-kit docs/design/0002-staging-sites.md）。親の鍵は検証専用アカウントのもの。GitHub の環境 staging に Deploy 用トークンを入れ、
//   D1 <database_name>-stg を作るだけ（Worker は <name>-staging。メール・Stripe・Turnstile・独自ドメイン・Google は検証では使わない：ADR-0007）。
// 1つのリポジトリに Worker が複数あるとき（coedo-kit の窓口と台帳）は --config で1つずつ。Deploy 用トークンはリポジトリに1つで、2回目からは飛ばす。
//
// 親の鍵は環境変数で渡す（引数に書かない。satou さんの PC では setup-service.sh が隠した入力欄で聞く。Actions では環境の秘密）:
//   CF_TOKEN_MAKER         Cloudflare のアカウントの API トークン。権限は「Account API Tokens: Edit」だけ（必須）
//   CLOUDFLARE_ACCOUNT_ID  Cloudflare のアカウント ID（必須）
//   RESEND_FULL_KEY        Resend の Full access の鍵（あればサービス用の送信だけの鍵を作る）
//   STRIPE_SETUP_KEY       Stripe の鍵（あれば商品・価格・Webhook を作る）。組織の鍵 sk_org_ なら STRIPE_CONTEXT=acct_… も
//   STRIPE_WORKER_KEY      Worker に入れる Stripe の鍵（あれば。Worker にまだ STRIPE_SECRET_KEY が無いときだけ入れる）
//   GitHub は gh の認証を使う（Actions では GH_TOKEN）。
//
// することと、それぞれの出典:
//  1. GitHub の環境 production を作る（REST「Create or update an environment」）
//  2. 一時トークン（1時間で切れる・最後に消す）を親トークンで作り、以降の Cloudflare の操作に使う
//     （POST /accounts/{id}/tokens。https://developers.cloudflare.com/fundamentals/api/how-to/create-via-api/ ）
//  3. Deploy 用トークン（Workers Scripts と D1 の Edit だけ）を作り、GitHub の環境の秘密 CLOUDFLARE_API_TOKEN・CLOUDFLARE_ACCOUNT_ID へ
//     （権限は https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/ ）
//     独自ドメイン（wrangler.jsonc の routes の custom_domain か --domain）があれば、そのゾーンだけの Zone Read と Workers Routes Write も足す。
//     前に作った <名前>-deploy に無ければ付け足す（値は変わらない）。手で作ったトークンは --rotate-deploy-token で作り直す
//     （「Zone > Workers Routes > Write, scoped to each affected zone」https://developers.cloudflare.com/workers/authorization/workers/ 。
//       有料サービスは coedoworks.com のサブドメインで出す：docs/decisions/0003-paid-services-on-coedoworks.md）
//  4. D1 を作る（無ければ）。ID は秘密ではないので表示し、AI が PR で wrangler.jsonc に入れる
//  5. Resend の送信だけの鍵（ドメインを限る）を作り、Worker の秘密 RESEND_API_KEY へ（https://resend.com/docs/api-reference/api-keys/create-api-key ）
//  6. Stripe の商品・価格（lookup_key で二重に作らない）と Webhook。Webhook の秘密は作ったときしか返らないので、その場で Worker へ
//     （https://docs.stripe.com/api/webhook_endpoints/object の secret「Only returned at creation」）
//  6b. --turnstile なら Turnstile のウィジェット（名前は Worker 名・managed）を作り、秘密を Worker の TURNSTILE_SECRET_KEY へ、サイトキー（公開してよい）は表示する
//     （POST /accounts/{id}/challenges/widgets、権限 Turnstile Sites Write。https://developers.cloudflare.com/turnstile/get-started/widget-management/api/ ）
//  6c. --auth-key なら AUTH_ENC_KEY（ログインの2要素の秘密を暗号にする鍵・ランダム32バイトの base64）を作り、Worker の秘密と GitHub の環境の秘密（控え）へ。
//     Worker にもうあれば作り直さない（変えると登録済みの認証アプリが使えなくなる。coedo-kit kit/totp.js）。
//  6d. --analytics-token なら、無料枠の見張り（coedo-kit Usage watch）用に Account Analytics Read だけのアカウントのトークン <名前>-analytics を作り、
//     GitHub の環境の秘密 CF_ANALYTICS_TOKEN へ。前に作った <名前>-analytics は消す。ユーザーのトークン（My Profile）はユーザーを外すと使えなくなるので、
//     CI の鍵はアカウントのトークンにそろえる（https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/ 。2026-12-09 会社アカウントへの移行）
//  7. --admin-token なら ADMIN_TOKEN（ランダム48字）を GitHub の環境の秘密へ
//  8. Google のログイン（OAuth クライアント）は API で作れない。リダイレクト URI を表示するだけ
// 値は gh / wrangler の標準入力で渡す（put-secrets.sh と同じ）。検査は scripts/check-setup-service.mjs。
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const CF = process.env.CF_API_BASE || 'https://api.cloudflare.com/client/v4';
const RESEND = process.env.RESEND_API_BASE || 'https://api.resend.com';
const STRIPE = process.env.STRIPE_API_BASE || 'https://api.stripe.com/v1';
const STRIPE_VERSION = process.env.STRIPE_VERSION || '2025-03-31.basil';
const WRANGLER = (process.env.WRANGLER || 'npx -y wrangler@4.171.0').split(' ');
const STRIPE_EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.payment_failed', 'invoice.paid'];

const report = { done: [], skipped: [], manual: [], info: [] };
const secrets = new Set(); // 出力に混ざったら伏せる（念のため）
const hide = (v) => { if (v) { secrets.add(v); if (process.env.GITHUB_ACTIONS === 'true') process.stdout.write(`::add-mask::${v}\n`); } return v; };
const scrub = (s) => { let t = String(s); for (const v of secrets) t = t.split(v).join('***'); return t; };
const log = (s) => process.stderr.write(scrub(s) + '\n');
class Stop extends Error {}
const die = (s) => { throw new Stop(s); };

function parseArgs(argv) {
  const a = { plans: [], adminToken: false, d1: true, mailDomain: 'send.coedoworks.com', webhookPath: '/api/stripe/webhook', googlePath: '/api/auth/google/callback' };
  const rest = [...argv];
  while (rest.length) {
    const x = rest.shift();
    if (x === '--repo') a.repo = rest.shift();
    else if (x === '--plan') a.plans.push(rest.shift());
    else if (x === '--admin-token') a.adminToken = true;
    else if (x === '--auth-key') a.authKey = true;
    else if (x === '--analytics-token') a.analytics = true;
    else if (x === '--backup-token') a.backup = true;
    else if (x === '--no-d1') a.d1 = false;
    else if (x === '--mail-domain') a.mailDomain = rest.shift();
    else if (x === '--app-url') a.appUrl = rest.shift();
    else if (x === '--config') a.config = rest.shift();
    else if (x === '--domain') a.domain = rest.shift();
    else if (x === '--rotate-deploy-token') a.rotate = true;
    else if (x === '--staging') a.staging = true;
    else if (x === '--turnstile') a.turnstile = (rest.shift() || '').split(',').filter(Boolean);
    else if (x.startsWith('-')) die(`知らない指定: ${x}`);
    else if (!a.name) a.name = x;
    else die(`名前は1つだけ: ${x}`);
  }
  if (!a.name || !/^[a-z][a-z0-9-]{1,62}$/.test(a.name)) die('使い方: node scripts/setup-service.mjs <名前（英小文字とハイフン）> [--plan key:商品名:円] [--admin-token]');
  a.repo ||= `satou-aaaaa/${a.name}`;
  a.config ||= 'wrangler.jsonc';
  if (!/^[A-Za-z0-9._/-]+\.jsonc?$/.test(a.config) || a.config.includes('..')) die(`--config はリポジトリの中の wrangler.jsonc の場所: ${a.config}`);
  a.plans = a.plans.map((p) => {
    const m = /^([a-z0-9_]+):(.+):(\d+)$/.exec(p || '');
    if (!m) die(`--plan は <key>:<商品名>:<月の円（税込）> の形: ${p}`);
    return { key: m[1], product: m[2], yen: Number(m[3]) };
  });
  if (a.domain !== undefined && !/^[a-z0-9-]+(\.[a-z0-9-]+){2,}$/.test(a.domain)) die(`--domain はサブドメインまで書く（例 hyoka.coedoworks.com）: ${a.domain}`);
  if (a.staging && (a.plans.length || a.domain || a.turnstile?.length || a.adminToken)) die('--staging では --plan・--domain・--turnstile・--admin-token を使わない（検証ではメール・決済・独自ドメインを使わない）');
  a.ghEnv = a.staging ? 'staging' : 'production';
  for (const d of a.turnstile || []) if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) die(`--turnstile はドメインを , で区切る（例 coedoworks.com）: ${d}`);
  for (const [k, v] of Object.entries(process.env)) if (/KEY|TOKEN|MAKER/.test(k) && v && argv.includes(v)) die(`${k} の値を引数に書かない（履歴に残る）`);
  return a;
}

// ---- 外の道具（値は標準入力だけ） ----
function run(cmd, args, { input, env, shell = false } = {}) {
  // Windows の npx は npx.cmd で、shell なしでは起こせない（wrangler の引数は空白を含まない）。gh は gh.exe なので shell なし
  const r = spawnSync(cmd, args, { input, env: { ...process.env, ...env }, encoding: 'utf8', shell });
  return { ok: r.status === 0, out: r.stdout || '', err: (r.stderr || '') + (r.error ? String(r.error) : '') };
}
const gh = (args, input) => run('gh', args, { input });
function ghSecretNames(repo, envName) {
  const r = gh(['secret', 'list', '-R', repo, '-e', envName, '--json', 'name']);
  if (!r.ok) die(`GitHub の秘密の一覧が読めない（gh auth login・権限 Environments）: ${r.err.trim()}`);
  return new Set(JSON.parse(r.out || '[]').map((s) => s.name));
}
function ghSecretSet(repo, name, value, envName) {
  // envName が無ければリポジトリの秘密（ops-backup の控えなど、環境を使わないもの）
  const r = gh(['secret', 'set', name, '-R', repo, ...(envName ? ['-e', envName] : [])], value);
  if (!r.ok) die(`GitHub の秘密 ${name} を入れられない: ${r.err.trim()}`);
  report.done.push(`GitHub ${repo} の${envName ? `環境 ${envName}` : 'リポジトリの秘密'} に ${name}`);
}
function workerSecretPut(cfToken, account, worker, name, value) {
  const r = run(WRANGLER[0], [...WRANGLER.slice(1), 'secret', 'put', name, '--name', worker], { input: value, shell: process.platform === 'win32', env: { CLOUDFLARE_API_TOKEN: cfToken, CLOUDFLARE_ACCOUNT_ID: account } });
  if (!r.ok) die(`Worker ${worker} に ${name} を入れられない: ${r.err.trim().split('\n').slice(-3).join(' ')}`);
  report.done.push(`Worker ${worker} の秘密 ${name}`);
}

async function http(base, path, { method = 'GET', token, body, form, headers = {} } = {}) {
  const h = { Authorization: `Bearer ${token}`, ...headers };
  let payload;
  if (body) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (form) { h['Content-Type'] = 'application/x-www-form-urlencoded'; payload = new URLSearchParams(form).toString(); }
  const res = await fetch(base + path, { method, headers: h, body: payload });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
  return { status: res.status, json };
}
const cfErr = (r) => (r.json.errors || []).map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${r.status}`;
async function cf(path, token, opt = {}) {
  const r = await http(CF, path, { token, ...opt });
  if (!r.json.success) die(`Cloudflare ${opt.method || 'GET'} ${path.replace(/[0-9a-f]{32}/g, '<account>')}: ${cfErr(r)}`);
  return r.json.result;
}
const stripeHeaders = () => ({ 'Stripe-Version': STRIPE_VERSION, ...(process.env.STRIPE_CONTEXT ? { 'Stripe-Context': process.env.STRIPE_CONTEXT } : {}) });
async function stripe(path, opt = {}) {
  const r = await http(STRIPE, path, { token: process.env.STRIPE_SETUP_KEY, headers: stripeHeaders(), ...opt });
  if (r.status >= 300) die(`Stripe ${opt.method || 'GET'} ${path.split('?')[0]}: ${r.json.error?.message || `HTTP ${r.status}`}`);
  return r.json;
}

// 独自ドメインへ付け替えたあと、外のサービスに残る古いアドレス（shared-workflows routines/onboarding.md 手順6-4）。
// API で直せないものだけ。Stripe の Webhook はこのスクリプトが移す。
function moveChecklist(oldHost, newHost, a = { googlePath: '/api/auth/google/callback' }) {
  return [
    `付け替えの確かめ（古い ${oldHost} → ${newHost}）。外に登録したアドレスを1つずつ直す：`,
    `  Google OAuth：承認済みのリダイレクト URI に https://${newHost}${a.googlePath} を足し、https://${oldHost}${a.googlePath} を消す（Google Cloud の「クライアント」）`,
    `  Stripe：Webhook は移した（↑）。ダッシュボードのカスタマーポータル・ブランドのリンクに古いアドレスがあれば直す`,
    `  メールのリンク・Checkout の戻り先は APP_URL から作る。コードや public/ に https://${oldHost} を直書きしていないか（test/domain.test.js）`,
    `  パスキーは登録したドメインでしか使えない。古いアドレスで登録した人には作り直してもらう`,
    `  そのほか：Search Console・死活監視（UptimeRobot など）・AI 用の MCP の接続先・会社のサイト（coedoworks-site の tools/services.mjs）`,
    `古いアドレス探し：各リポジトリで git grep -n "${oldHost}"、プロジェクトのメモリを「workers.dev」で探し、新しいアドレスに直す（記録の過去の行は「→ 移した」と足す）`,
  ];
}

// ---- 手順 ----
async function main() {
  const a = parseArgs(process.argv.slice(2));
  const maker = hide(process.env.CF_TOKEN_MAKER);
  const account = hide(process.env.CLOUDFLARE_ACCOUNT_ID);
  hide(process.env.RESEND_FULL_KEY); hide(process.env.STRIPE_SETUP_KEY); hide(process.env.STRIPE_WORKER_KEY);
  if (!maker || !account) die('CF_TOKEN_MAKER と CLOUDFLARE_ACCOUNT_ID が要る（setup-service.sh が聞く。Actions では環境 service-setup の秘密）');

  // --backup-token：Cloudflare の外へ控えを置く Actions（ops-backup の cf-backup.yml）用の読み取り専用トークン。
  // D1 Read と、全ゾーンの Zone Read・DNS Read だけ（書けない）。<名前>-backup を作り、前のを消す。wrangler.jsonc は読まない（--repo にはリポジトリの秘密として入れる）
  if (a.backup) {
    const groups = await cf(`/accounts/${account}/tokens/permission_groups`, maker);
    const gid = (name) => (groups.find((g) => g.name === name)
      || die(`Cloudflare の権限「${name}」が見つからない。近い名前: ${groups.map((g) => g.name).filter((n) => n.includes(name.split(' ')[0])).slice(0, 8).join(' / ')}`)).id;
    const acct = `com.cloudflare.api.account.${account}`;
    const policies = [
      { effect: 'allow', permission_groups: [{ id: gid('D1 Read') }], resources: { [acct]: '*' } },
      { effect: 'allow', permission_groups: ['Zone Read', 'DNS Read'].map((n) => ({ id: gid(n) })), resources: { [acct]: { 'com.cloudflare.api.account.zone.*': '*' } } },
    ];
    const bname = `${a.name}-backup`;
    const prev = (await cf(`/accounts/${account}/tokens?per_page=50`, maker)).filter((x) => x.name === bname);
    const bt = await cf(`/accounts/${account}/tokens`, maker, { method: 'POST', body: { name: bname, policies } });
    ghSecretSet(a.repo, 'CF_BACKUP_API_TOKEN', hide(bt.value), null);
    ghSecretSet(a.repo, 'CF_ACCOUNT_ID', account, null);
    report.done.push(`控え用トークン ${bname}（D1 Read・DNS Read だけ）を ${a.repo} の秘密 CF_BACKUP_API_TOKEN へ`);
    for (const o of prev) {
      const d = await http(CF, `/accounts/${account}/tokens/${o.id}`, { method: 'DELETE', token: maker });
      (d.json.success ? report.done : report.manual).push(`前の控え用トークンを${d.json.success ? '消した' : `消せなかった（画面で消す）: ${cfErr(d)}`}`);
    }
    return;
  }

  // wrangler.jsonc から Worker 名・D1 名・APP_URL を読む（無ければ名前から）
  const wj = gh(['api', `repos/${a.repo}/contents/${a.config}`, '-H', 'Accept: application/vnd.github.raw']);
  if (!wj.ok) die(`${a.repo} の ${a.config} が読めない（リポジトリが先。shared-workflows の scripts/create-repo.sh）: ${wj.err.trim()}`);
  const pick = (re) => (re.exec(wj.out) || [])[1];
  // 検証（--staging）は wrangler の環境 staging：Worker は <name>-staging、D1 は <database_name>-stg（各サービスの test/staging.test.js がこの名前を見る）
  const sfx = (v, x) => (a.staging ? `${v}${x}` : v);
  const worker = sfx(pick(/"name"\s*:\s*"([^"]+)"/) || a.name, '-staging');
  const dbName = sfx(pick(/"database_name"\s*:\s*"([^"]+)"/) || a.name, '-stg');
  const dbIdNow = a.staging ? (pick(new RegExp(`"database_name"\\s*:\\s*"${dbName}"\\s*,\\s*"database_id"\\s*:\\s*"([^"]+)"`)) || '') : (pick(/"database_id"\s*:\s*"([^"]+)"/) || '');
  const appUrl = a.staging ? '' : (a.appUrl || pick(/"APP_URL"\s*:\s*"([^"]+)"/) || '').replace(/\/$/, '');
  const domain = a.staging ? '' : (a.domain || pick(/"pattern"\s*:\s*"([^"/*]+)"\s*,\s*"custom_domain"\s*:\s*true/) || '');
  const zoneName = domain.split('.').slice(-2).join('.');
  // 値段（--plan）が無い自社用の画面（帳簿など）も、人が開くアドレス（APP_URL）があれば同じ（incidents/2026-12-09-books-on-workers-dev.md）
  if (/\.workers\.dev$/.test(new URL(appUrl || 'https://x.invalid').hostname)) {
    report.manual.push('APP_URL が workers.dev のまま。会社のサービス（有料も自社用も）は coedoworks.com のサブドメインで出す（shared-workflows の docs/decisions/0003）。wrangler.jsonc に routes の custom_domain と APP_URL を入れる PR のあと、もう一度動かす。パスキーを登録する前に');
  }
  log(`▶ ${a.repo}（Worker ${worker}${appUrl ? `・${appUrl}` : ''}）`);

  // 1. GitHub の環境
  const env = gh(['api', '-X', 'PUT', `repos/${a.repo}/environments/${a.ghEnv}`, '--silent']);
  if (!env.ok) die(`GitHub の環境 ${a.ghEnv} を作れない（権限 Administration）: ${env.err.trim()}`);
  const ghHas = ghSecretNames(a.repo, a.ghEnv);
  const tokenName = a.staging ? `${a.name}-staging-deploy` : `${a.name}-deploy`;

  // 2. 一時トークン
  const groups = await cf(`/accounts/${account}/tokens/permission_groups`, maker);
  const gid = (name) => (groups.find((g) => g.name === name)
    || die(`Cloudflare の権限「${name}」が見つからない。近い名前: ${groups.map((g) => g.name).filter((n) => n.includes(name.split(' ')[0])).slice(0, 8).join(' / ')}`)).id;
  const policy = (names) => [{ effect: 'allow', permission_groups: names.map((n) => ({ id: gid(n) })), resources: { [`com.cloudflare.api.account.${account}`]: '*' } }];
  const DEPLOY_PERMS = ['Workers Scripts Write', 'D1 Write'];
  const ZONE_PERMS = ['Zone Read', 'Workers Routes Write'];
  const zonePolicy = (resources) => ({ effect: 'allow', permission_groups: ZONE_PERMS.map((n) => ({ id: gid(n) })), resources });
  // 一時トークンは、ゾーンの ID を引くためにこのアカウントのゾーンを読める（1時間で切れる・最後に消す）
  const tmpPolicies = [...policy(a.turnstile?.length ? [...DEPLOY_PERMS, 'Turnstile Sites Write'] : DEPLOY_PERMS), ...(domain ? [zonePolicy({ [`com.cloudflare.api.account.${account}`]: { 'com.cloudflare.api.account.zone.*': '*' } })] : [])];
  const tmp = await cf(`/accounts/${account}/tokens`, maker, { method: 'POST', body: {
    name: `setup-${a.name}-tmp`, policies: tmpPolicies, expires_on: new Date(Date.now() + 3600e3).toISOString().replace(/\.\d+Z$/, 'Z'),
  } });
  const t = hide(tmp.value);
  try {
    // 作ったばかりのトークンは、すぐには通らないことがある（2026-12-09 定額評価で D1 の一覧が 10000 Authentication error）。
    // 通るまで待つ（GET /accounts/{id}/tokens/verify。最大およそ60秒）
    for (let i = 0; ; i++) {
      const v = await http(CF, `/accounts/${account}/tokens/verify`, { token: t });
      if (v.json.success && v.json.result?.status === 'active') {
        const probe = await http(CF, `/accounts/${account}/d1/database?per_page=1`, { token: t });
        if (probe.json.success) break;
      }
      if (i >= 20) die('一時トークンが60秒たっても通らない（Cloudflare の反映待ち）。しばらくしてもう一度動かす');
      await new Promise((r) => setTimeout(r, Number(process.env.CF_PROPAGATION_WAIT_MS ?? 3000)));
    }
    // 3. Deploy 用トークン（独自ドメインがあれば、そのゾーンだけの権限も）
    let deployPolicies = policy(DEPLOY_PERMS);
    if (domain) {
      const zone = (await cf(`/zones?name=${encodeURIComponent(zoneName)}`, t))[0] || die(`Cloudflare にゾーン ${zoneName} が無い（${domain} を付けられない）`);
      if (zone.status !== 'active') die(`ゾーン ${zoneName} がまだ Active でない（${zone.status}）`);
      deployPolicies = [...deployPolicies, zonePolicy({ [`com.cloudflare.api.account.zone.${zone.id}`]: '*' })];
      report.info.push(`独自ドメイン ${domain}（ゾーン ${zoneName}）。Deploy で wrangler が付ける`);
    }
    const zoneIds = (ps) => (ps || []).flatMap((x) => Object.keys(x.resources || {})).filter((k) => k.startsWith('com.cloudflare.api.account.zone.')).sort().join(',');
    const ours = (await cf(`/accounts/${account}/tokens?per_page=50`, maker)).find((x) => x.name === tokenName);
    if (ghHas.has('CLOUDFLARE_API_TOKEN') && !a.rotate) {
      if (ours && zoneIds(ours.policies) !== zoneIds(deployPolicies)) {
        await cf(`/accounts/${account}/tokens/${ours.id}`, maker, { method: 'PUT', body: { name: ours.name, status: ours.status || 'active', policies: deployPolicies } });
        report.done.push(`Deploy 用トークン ${ours.name} の権限を付け直した${domain ? `（${zoneName} の Workers Routes）` : ''}`);
      } else report.skipped.push('CLOUDFLARE_API_TOKEN（GitHub にもうある）');
      if (!ours && domain) report.info.push('CLOUDFLARE_API_TOKEN は手で作ったトークン。独自ドメインで Deploy が権限で落ちたら --rotate-deploy-token で作り直す');
    } else {
      const dep = await cf(`/accounts/${account}/tokens`, maker, { method: 'POST', body: { name: tokenName, policies: deployPolicies } });
      ghSecretSet(a.repo, 'CLOUDFLARE_API_TOKEN', hide(dep.value), a.ghEnv);
      if (ours) {
        const d = await http(CF, `/accounts/${account}/tokens/${ours.id}`, { method: 'DELETE', token: maker });
        (d.json.success ? report.done : report.manual).push(`前の Deploy 用トークン ${ours.name} を${d.json.success ? '消した' : `消せなかった（画面で消す）: ${cfErr(d)}`}`);
      }
      if (a.rotate && !ours) report.info.push('手で作った前のトークンは Cloudflare の画面（API トークン）で消す');
    }
    if (ghHas.has('CLOUDFLARE_ACCOUNT_ID')) report.skipped.push('CLOUDFLARE_ACCOUNT_ID（GitHub にもうある）');
    else ghSecretSet(a.repo, 'CLOUDFLARE_ACCOUNT_ID', account, a.ghEnv);

    // 3b. 無料枠の見張り用（Account Analytics Read だけ）。作り直すたびに前のものを消す
    if (a.analytics) {
      const aname = `${a.name}-analytics`;
      const prev = (await cf(`/accounts/${account}/tokens?per_page=50`, maker)).filter((x) => x.name === aname);
      const at = await cf(`/accounts/${account}/tokens`, maker, { method: 'POST', body: { name: aname, policies: policy(['Account Analytics Read']) } });
      ghSecretSet(a.repo, 'CF_ANALYTICS_TOKEN', hide(at.value), a.ghEnv);
      report.done.push(`見張り用トークン ${aname}（Account Analytics Read だけ）を GitHub の環境の秘密 CF_ANALYTICS_TOKEN へ`);
      for (const o of prev) {
        const d = await http(CF, `/accounts/${account}/tokens/${o.id}`, { method: 'DELETE', token: maker });
        (d.json.success ? report.done : report.manual).push(`前の見張り用トークンを${d.json.success ? '消した' : `消せなかった（画面で消す）: ${cfErr(d)}`}`);
      }
      report.info.push('ユーザーのトークン（My Profile）で作った前の見張り用トークンがあれば、Cloudflare の画面で消す');
    }

    // 4. D1
    // wrangler.jsonc に d1_databases が無い Worker（静的ページだけ）には作らない（2026-12-09 zairyu-kigen で作りかけた）
    if (a.d1 && !/"d1_databases"/.test(wj.out)) report.skipped.push('D1（wrangler.jsonc に d1_databases が無い）');
    else if (a.d1) {
      const found = (await cf(`/accounts/${account}/d1/database?name=${encodeURIComponent(dbName)}`, t)).find((d) => d.name === dbName);
      const db = found || await cf(`/accounts/${account}/d1/database`, t, { method: 'POST', body: { name: dbName } });
      (found ? report.skipped : report.done).push(`D1 ${dbName}${found ? '（もうある）' : ''}`);
      if (db.uuid !== dbIdNow) report.info.push(`wrangler.jsonc の${a.staging ? ' env.staging の' : ''} database_id を ${db.uuid} に（AI が PR で）`);
    }
    if (a.staging) { report.info.push(`検証の Worker は ${worker}（Actions「Staging」が出す。AUTH_ENC_KEY も Staging が作る）`); return; }

    // Worker にある秘密の名前（Worker がまだ無ければ空）
    const ws = await http(CF, `/accounts/${account}/workers/scripts/${worker}/secrets`, { token: t });
    const workerHas = new Set(ws.json.success ? ws.json.result.map((s) => s.name) : []);
    if (!ws.json.success && ws.status !== 404) die(`Worker の秘密の一覧が読めない: ${cfErr(ws)}`);

    // 5. Resend
    if (workerHas.has('RESEND_API_KEY')) report.skipped.push('RESEND_API_KEY（Worker にもうある）');
    else if (!process.env.RESEND_FULL_KEY) report.manual.push('RESEND_API_KEY：RESEND_FULL_KEY を渡せば自動で作る');
    else {
      const ds = await http(RESEND, '/domains', { token: process.env.RESEND_FULL_KEY });
      const dom = (ds.json.data || []).find((d) => d.name === a.mailDomain) || die(`Resend にドメイン ${a.mailDomain} が無い（${ds.status}）`);
      const k = await http(RESEND, '/api-keys', { method: 'POST', token: process.env.RESEND_FULL_KEY, body: { name: worker.slice(0, 50), permission: 'sending_access', domain_id: dom.id } });
      if (!k.json.token) die(`Resend の鍵を作れない: ${k.json.message || k.status}`);
      workerSecretPut(t, account, worker, 'RESEND_API_KEY', hide(k.json.token));
    }

    // 6. Stripe
    if (!process.env.STRIPE_SETUP_KEY) { if (a.plans.length) report.manual.push('Stripe：STRIPE_SETUP_KEY を渡せば商品・価格・Webhook を作る'); }
    // 組織の鍵（sk_org_）は相手のアカウント（Stripe-Context）が無いと何もできない。指定が無ければ Stripe は飛ばす（2026-12-09 独自ドメインだけの回で止まった）
    else if (process.env.STRIPE_SETUP_KEY.startsWith('sk_org_') && !process.env.STRIPE_CONTEXT) report.skipped.push('Stripe（組織の鍵の相手のアカウント stripe_account の指定が無い）');
    else {
      for (const p of a.plans) {
        const lookup = `${a.name}-${p.key}`;
        const have = (await stripe(`/prices?active=true&lookup_keys[]=${encodeURIComponent(lookup)}`)).data[0];
        let price = have;
        if (!have) {
          const prod = await stripe('/products', { method: 'POST', form: { name: p.product, 'metadata[app]': a.name } });
          price = await stripe('/prices', { method: 'POST', form: { product: prod.id, currency: 'jpy', unit_amount: String(p.yen), 'recurring[interval]': 'month', tax_behavior: 'inclusive', lookup_key: lookup } });
          report.done.push(`Stripe の商品「${p.product}」月${p.yen}円`);
        } else report.skipped.push(`Stripe の価格 ${lookup}（もうある）`);
        report.info.push(`STRIPE_PRICE_${p.key.toUpperCase()} = ${price.id}（${price.livemode ? '本番' : 'サンドボックス'}。AI が PR で wrangler.jsonc に）`);
      }
      if (!appUrl) report.manual.push('Stripe の Webhook：wrangler.jsonc に APP_URL が無いので作れない（--app-url で指定）');
      else {
        const url = appUrl + a.webhookPath;
        const hooks = (await stripe('/webhook_endpoints?limit=100')).data;
        // 同じサービスの前の宛先（workers.dev など）は、新しい宛先ができたら止める（消さない。Stripe の画面で戻せる）
        const isOwnWorkersDev = (u) => { const x = new URL(u); return x.hostname.startsWith(`${worker}.`) && x.hostname.endsWith('.workers.dev') && x.pathname === a.webhookPath; };
        const old = hooks.filter((h) => h.url !== url && h.status !== 'disabled'
          && (h.metadata?.app === a.name || isOwnWorkersDev(h.url)));
        if (hooks.some((h) => h.url === url)) {
          const have = hooks.find((h) => h.url === url);
          // 後から増えた知らせ（支払い失敗後の催促。coedo-kit ADR-0022）が無ければ足す（'*' なら全部入っている）
          const missing = STRIPE_EVENTS.filter((e) => !(have.enabled_events ?? []).includes(e) && !(have.enabled_events ?? []).includes('*'));
          if (missing.length) {
            const form = {}; [...new Set([...(have.enabled_events ?? []), ...STRIPE_EVENTS])].forEach((e, i) => { form[`enabled_events[${i}]`] = e; });
            await stripe(`/webhook_endpoints/${have.id}`, { method: 'POST', form });
            report.done.push(`Stripe の Webhook ${url} に知らせを足した（${missing.join('・')}）`);
          } else report.skipped.push(`Stripe の Webhook ${url}（もうある）`);
          if (!workerHas.has('STRIPE_WEBHOOK_SECRET')) report.manual.push('STRIPE_WEBHOOK_SECRET：Webhook はあるが Worker に秘密が無い。秘密は作ったときしか返らないので、Stripe の画面で「署名シークレット」を表示して put-secrets.sh -w で入れる');
        } else {
          const form = { url, 'metadata[app]': a.name };
          STRIPE_EVENTS.forEach((e, i) => { form[`enabled_events[${i}]`] = e; });
          const hook = await stripe('/webhook_endpoints', { method: 'POST', form });
          workerSecretPut(t, account, worker, 'STRIPE_WEBHOOK_SECRET', hide(hook.secret));
          report.done.push(`Stripe の Webhook ${url}（6つの知らせ）`);
        }
        for (const h of old) {
          await stripe(`/webhook_endpoints/${h.id}`, { method: 'POST', form: { disabled: 'true' } });
          report.done.push(`前の Webhook ${h.url} を止めた`);
        }
      }
    }
    if (workerHas.has('STRIPE_SECRET_KEY')) report.skipped.push('STRIPE_SECRET_KEY（Worker にもうある）');
    else if (process.env.STRIPE_WORKER_KEY) workerSecretPut(t, account, worker, 'STRIPE_SECRET_KEY', process.env.STRIPE_WORKER_KEY);
    else if (a.plans.length) report.manual.push('STRIPE_SECRET_KEY：Stripe の鍵は API で作れない。そのアカウントの制限付きキーを画面で作り、STRIPE_WORKER_KEY で渡す');

    // 6b. Turnstile（問い合わせフォームのロボットよけ）
    if (a.turnstile?.length) {
      const list = await cf(`/accounts/${account}/challenges/widgets?per_page=50`, t);
      let w = list.find((x) => x.name === worker);
      let secret;
      if (!w) {
        w = await cf(`/accounts/${account}/challenges/widgets`, t, { method: 'POST', body: { name: worker, domains: a.turnstile, mode: 'managed' } });
        secret = w.secret;
        report.done.push(`Turnstile のウィジェット ${worker}（${a.turnstile.join('・')}）`);
      } else report.skipped.push(`Turnstile のウィジェット ${worker}（もうある）`);
      if (workerHas.has('TURNSTILE_SECRET_KEY')) report.skipped.push('TURNSTILE_SECRET_KEY（Worker にもうある）');
      else {
        secret ||= (await cf(`/accounts/${account}/challenges/widgets/${w.sitekey}`, t)).secret;
        workerSecretPut(t, account, worker, 'TURNSTILE_SECRET_KEY', hide(secret));
      }
      report.info.push(`TURNSTILE_SITE_KEY = ${w.sitekey}（公開してよい値。フォームの data-sitekey に）`);
    }

    // 6c. ログインの暗号の鍵（人が作らない。2026-12-09 PowerShell 5.1 に無い関数を渡しかけた）
    if (a.authKey) {
      if (workerHas.has('AUTH_ENC_KEY')) {
        report.skipped.push('AUTH_ENC_KEY（Worker にもうある。作り直すと登録済みの認証アプリが使えなくなる）');
        if (!ghHas.has('AUTH_ENC_KEY')) report.info.push('AUTH_ENC_KEY の控えは GitHub に無い（Worker の値は読み出せないので写せない）');
      } else if (ghHas.has('AUTH_ENC_KEY')) {
        report.manual.push('AUTH_ENC_KEY：GitHub に控えがあるのに Worker に無い。GitHub の値は読めないので、Worker を作り直したなら控えを使う workflow で入れ直す（新しく作ると控えと食い違う）');
      } else {
        const key = hide(randomBytes(32).toString('base64'));
        workerSecretPut(t, account, worker, 'AUTH_ENC_KEY', key);
        ghSecretSet(a.repo, 'AUTH_ENC_KEY', key, a.ghEnv);
      }
    }

    // 7. 合言葉
    if (a.adminToken) {
      if (ghHas.has('ADMIN_TOKEN')) report.skipped.push('ADMIN_TOKEN（GitHub にもうある）');
      else ghSecretSet(a.repo, 'ADMIN_TOKEN', hide(randomBytes(36).toString('base64url').slice(0, 48)), a.ghEnv);
    }

    // 8. Google
    if (appUrl) report.manual.push(`Google ログインを使うなら：OAuth クライアントは API で作れない。Google Cloud の「クライアント」で、承認済みのリダイレクト URI に ${appUrl}${a.googlePath} を足す`);

    // 9. 付け替えの後片付け：外に登録した古いアドレスと、メモリ・docs に残る古いアドレス（incidents/2026-12-09-old-url-after-move.md）
    if (domain) {
      const sub = await http(CF, `/accounts/${account}/workers/subdomain`, { token: t });
      const oldHost = `${worker}.${sub.json.success && sub.json.result?.subdomain ? sub.json.result.subdomain : '<アカウント>'}.workers.dev`;
      for (const s of moveChecklist(oldHost, domain, a)) report.manual.push(s);
    }
  } finally {
    const del = await http(CF, `/accounts/${account}/tokens/${tmp.id}`, { method: 'DELETE', token: maker });
    if (!del.json.success) report.manual.push(`一時トークン setup-${a.name}-tmp を消せなかった（1時間で切れる）: ${cfErr(del)}`);
  }
}

main().then(() => {
  const out = [];
  for (const s of report.done) out.push(`✓ ${s}`);
  for (const s of report.skipped) out.push(`↷ ${s}`);
  for (const s of report.info) out.push(`→ ${s}`);
  for (const s of report.manual) out.push(`✋ ${s}`);
  process.stdout.write(scrub(out.join('\n')) + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) spawnSync('sh', ['-c', 'cat >> "$GITHUB_STEP_SUMMARY"'], { input: scrub(out.map((l) => `- ${l}`).join('\n')) + '\n' });
}, (e) => {
  log(`✗ ${e instanceof Stop ? e.message : e.stack}`);
  if (report.done.length) log(`（ここまでに済んだもの：${report.done.join('、')}。もう一度動かせば続きから）`);
  process.exit(1);
});
