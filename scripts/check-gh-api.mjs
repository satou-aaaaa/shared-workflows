// gh-api.mjs の「401 のとき gh api で読み直す」の検査（incidents/2026-12-28-patrol-401-proxy-token.md）。
// 偽の鍵で GitHub を読むと 401 が返る。そのとき PATH 先頭の偽 gh（下で作る）で読み直し、本文が返ることを確かめる。
import { mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseGhInclude } from './gh-api.mjs';

const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };

const r = parseGhInclude('HTTP/2.0 200 OK\r\nX-Ratelimit-Remaining: 42\r\nLink: <https://x/?page=2>; rel="next"\r\n\r\n{"a":1}');
if (r.status !== 200 || r.headers.get('x-ratelimit-remaining') !== '42' || r.body !== '{"a":1}') fail('parseGhInclude が状態・ヘッダー・本文に分けられない');
if (parseGhInclude('HTTP/2.0 404 Not Found\n\n{"message":"x"}').status !== 404) fail('parseGhInclude が 404 を読めない');

const dir = mkdtempSync(join(tmpdir(), 'fakegh-'));
writeFileSync(join(dir, 'gh'), '#!/bin/sh\nprintf \'HTTP/2.0 200 OK\\r\\n\\r\\n{"via":"gh"}\'\n');
chmodSync(join(dir, 'gh'), 0o755);
process.env.PATH = `${dir}:${process.env.PATH}`;
const { makeApi } = await import('./gh-api.mjs');
const api = makeApi('proxy-not-a-real-token');
let j;
try { j = await api('rate_limit'); } catch (e) { fail(`401 のあと gh で読み直せない: ${e.message}`); }
if (j.via !== 'gh') fail(`gh で読み直した本文が返らない: ${JSON.stringify(j)}`);
console.log('✓ gh-api: 401 のとき gh api で読み直す');
