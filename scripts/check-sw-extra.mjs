// ひな形 template/sw.js の「追加で保存するファイル」の枠（EXTRA。国旗193枚など）の動きを、ブラウザなしで確かめる（Lint から呼ぶ。Claude は使わない）。#278・kokki-shuto
//   使い方: node scripts/check-sw-extra.mjs
// 見ること: ① EXTRA のファイルは1つずつ入れ、1つ取れなくても入れるのは続く（SHELL は addAll なので1つでも失敗すれば全部失敗）
//          ② 取れた EXTRA のファイルは activate の掃除で消さない（SHELL 以外を消す掃除に巻き込まない）
//          ③ EXTRA の枠が無い古い写し（game:begin〜end の中に EXTRA が無い）でも、そのまま動く
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const tpl = readFileSync(new URL('../template/sw.js', import.meta.url), 'utf8');
let ng = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ' ' + JSON.stringify(info)}`); if (!ok) ng++; };

function boot(code, { failing = [], preset = [] } = {}) {
  const listeners = {};
  const stored = new Map(preset.map((p) => [p, 'x'])); // pathname → 中身
  const cache = {
    addAll: async (reqs) => { for (const r of reqs) { const p = new URL(r.url).pathname; if (failing.includes(p)) throw new TypeError('addAll failed'); } for (const r of reqs) stored.set(new URL(r.url).pathname, 'shell'); },
    add: async (r) => { const req = typeof r === 'string' ? { url: new URL(r, 'https://x.test/').href } : r; const p = new URL(req.url).pathname; if (failing.includes(p)) throw new TypeError('add failed'); stored.set(p, 'extra'); },
    put: async (k, v) => { stored.set(typeof k === 'string' ? k : new URL(k.url).pathname, v); },
    keys: async () => [...stored.keys()].map((p) => ({ url: 'https://x.test' + p })),
    delete: async (r) => stored.delete(new URL(r.url).pathname),
    match: async () => undefined,
  };
  const ctx = {
    self: { addEventListener: (t, f) => (listeners[t] = f), location: { origin: 'https://x.test', href: 'https://x.test/sw.js', toString: () => 'https://x.test/sw.js' }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => ['game-v1'], delete: async () => true, match: async () => undefined },
    fetch: async () => new Response('x'), setTimeout, clearTimeout, URL, Request: class { constructor(u, o) { this.url = new URL(u, 'https://x.test/sw.js').href; this.cache = o && o.cache; } }, Response, Headers, Promise, Uint8Array, console,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const run = async (type) => { let p; listeners[type]({ waitUntil: (x) => { p = x; } }); return p.then(() => 'ok', (e) => 'error:' + e.message); };
  return { stored, install: () => run('install'), activate: () => run('activate') };
}
const withExtra = (list) => tpl.replace(/^const EXTRA = \[\];/m, `const EXTRA = ${JSON.stringify(list)};`);

check('template/sw.js の game:begin〜game:end の中に const EXTRA = []; の枠がある', /\/\/ game:begin[\s\S]*?^const EXTRA = \[\];[\s\S]*?\/\/ game:end/m.test(tpl), null);
{
  const t = boot(withExtra(['./flags/a.svg', './flags/b.svg', './flags/c.svg']), { failing: ['/flags/b.svg'] });
  const r = await t.install();
  check('EXTRA のファイルが1つ取れなくても、install は成功し、ほかの EXTRA と SHELL は入る', r === 'ok' && t.stored.has('/flags/a.svg') && t.stored.has('/flags/c.svg') && !t.stored.has('/flags/b.svg') && t.stored.has('/index.html'), { r, saved: [...t.stored.keys()] });
}
{
  const t = boot(withExtra(['./flags/a.svg']), { preset: ['/index.html', '/flags/a.svg', '/old/stray.png'] });
  await t.activate();
  check('activate の掃除は EXTRA のファイルを消さず、SHELL でも EXTRA でもないものは消す', t.stored.has('/flags/a.svg') && t.stored.has('/index.html') && !t.stored.has('/old/stray.png'), [...t.stored.keys()]);
}
{
  // 枠に EXTRA が無い古い写し（版1の枠をそのまま入れたもの）でも動く
  const old = tpl.replace(/^const EXTRA = \[\];.*\n/m, '');
  const t = boot(old);
  const r = await t.install();
  const a = await t.activate();
  check('枠に EXTRA が無い古い写しでも install・activate が動く', !/\bconst EXTRA\b/.test(old) && r === 'ok' && a === 'ok', { r, a });
}
if (ng) { console.error(`✗ sw.js の EXTRA の検査が ${ng} 件落ちた`); process.exit(1); }
