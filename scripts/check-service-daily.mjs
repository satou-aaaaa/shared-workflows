#!/usr/bin/env node
// service-daily.yml の決まりを見る（incidents/2026-12-19-service-daily-closed-service.md）：
//   終了したサービス（410）で毎朝の回が赤にならないこと、終了済みの呼び先を matrix に残さないこと。
import { readFileSync } from 'node:fs';
const y = readFileSync(new URL('../.github/workflows/service-daily.yml', import.meta.url), 'utf8');
const errors = [];
if (!/"\$code" = "410"/.test(y)) errors.push('410（終了したサービス）を飛ばす処理が無い');
if (!/%\{http_code\}/.test(y)) errors.push('応答の番号を見ていない（curl -f だけだと 410 と 5xx を区別できない）');
if (/curl -fsS/.test(y)) errors.push('curl -f では 410 を見分けられない');
const CLOSED = ['manga.coedoworks.com']; // サービスを終了したら足す
for (const h of CLOSED) if (new RegExp(`^\\s*- https://${h.replace(/\./g, '\\.')}`, 'm').test(y)) errors.push(`終了したサービスを matrix に残している: ${h}`);
if (errors.length) { console.error(errors.map((e) => `✗ service-daily: ${e}`).join('\n')); process.exit(1); }
console.log('service-daily: 形はそろっています');
