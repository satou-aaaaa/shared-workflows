#!/usr/bin/env node
// 学習ゲーム（ひな形の画面：開始ボタン #go-*・選び肢 .ch・次へ #next）を、決まったやり方で通しで遊ぶ（Claude は使わない）。
// 「中身を読まずに当たるか」を見る：長い順（long）・いつも A（first）・でたらめ（rand）で、初めの1回で当たった数を数える。
// でたらめより long・first がはっきり多く当たるなら、見ただけで当たる手がかりがある（routines/game-fun.md）。
// 使い方: node scripts/game-play.mjs <ゲームのフォルダ> <ボタンid（go-d・go-h・go-p）> <long|first|rand|mid> [回数]
//   出力: [{ qs: 問題の数, tries: 押した数, tries2: 2段目で押した数, first: 初めの1回で当たった数, sec: かかった秒, qtexts: 問いの頭 }]
//   ブラウザ: クラウドの会話では CHROMIUM_PATH=/opt/pw-browsers/chromium（ゲームの playwright の版とちがうとき）
//   mid ＝ 数の選び肢を大きさの順に並べて真ん中を選ぶ（数でない選び肢はでたらめ）。mid が rand よりはっきり多く当たるなら、まちがいの選び肢が正解を大きさで挟んでいる（game-fun の「△ 大きさの真ん中」。2026-12-22 に 税のゲーム4本で 91〜93%）
// きっかけ: 2026-11-21 悪質商法みやぶりで、長い順に選ぶと今日の5件の8割が1回目で当たった（でたらめは2割）
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const [dir, btn, how = "rand", runs = "1"] = process.argv.slice(2);
const root = path.resolve(dir);
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } const t = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".webmanifest": "application/json" }[path.extname(f)] || "application/octet-stream"; r.writeHead(200, { "content-type": t + "; charset=utf-8" }); r.end(d); }); }).listen(0);
const port = srv.address().port;
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const out = [];
for (let k = 0; k < +runs; k++) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); if (window.Core && Core.coach && Core.coach.active()) Core.coach.leave(); }); // はじめての練習1問と吹き出し（game-core）はやめてホームへ
  await p.click("#" + btn); await p.waitForTimeout(200);
  const t0 = Date.now(); let qs = 0, tries = 0, tries2 = 0, first = 0, seen = [];
  for (let step = 0; step < 400; step++) {
    const st = await p.evaluate(() => {
      const vis = (e) => e && e.offsetParent !== null;
      const nx = document.getElementById("next"); if (vis(nx)) return { next: true };
      const sure = [...document.querySelectorAll("button")].filter((x) => vis(x) && /自信/.test(x.textContent) && !x.disabled);
      const pick = (sel) => [...document.querySelectorAll(sel)].map((x, i) => { x.dataset.gp = String(i); return x; }).filter((x) => vis(x) && !x.disabled && !x.classList.contains("ng"));
      let ch = pick(".ch"), s2 = 0;
      if (!ch.length) { ch = pick(".why button"); s2 = 1; } // 2段目（depth の「なぜ？」・「どの決まり？」。.ch でない button）。2026-11-30 2段目で止まって1問しか遊べなかった
      const q = document.getElementById("q")?.textContent || "";
      return { sure: sure.length, s2, ch: ch.map((x) => ({ j: x.dataset.gp, t: x.textContent.trim() })), q, all: [...document.querySelectorAll(".ch")].map((x) => x.textContent.trim()).join("|") }; // 問いの id が無い画面もあるので、選び肢の並びで問題を見分ける
    });
    if (st.next) { await p.click("#next"); await p.waitForTimeout(80); continue; }
    if (!st.ch.length) break;
    if (st.s2) { tries2++; await p.click(`.why button[data-gp="${st.ch[Math.floor(Math.random() * st.ch.length)].j}"]`); await p.waitForTimeout(80); continue; } // 2段目はでたらめに押して先へ進む（1回目の正解は1段目だけ数える）
    const fresh = !seen.length || seen[seen.length - 1] !== st.q + st.all;
    if (fresh) { qs++; seen.push(st.q + st.all); }
    let c = st.ch;
    if (how === "long") c = [...c].sort((a, b2) => b2.t.length - a.t.length);
    else if (how === "rand") c = [...c].sort(() => Math.random() - 0.5);
    else if (how === "mid") { // 数を取り出せる選び肢だけ大きさで並べ、真ん中（偶数個なら小さい方から見て真ん中の次）を先頭にする。取り出せなければでたらめ
      const num = (t) => { const m = t.replace(/,/g, "").match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
      if (c.length >= 3 && c.every((x) => !Number.isNaN(num(x.t)))) { const o = [...c].sort((a, b2) => num(a.t) - num(b2.t)), mid = o.splice(Math.floor(o.length / 2), 1); c = [...mid, ...o]; }
      else c = [...c].sort(() => Math.random() - 0.5);
    }
    tries++;
    const before = await p.evaluate(() => document.querySelectorAll(".ch.ok").length);
    await p.click(`.ch[data-gp="${c[0].j}"]`); await p.waitForTimeout(80);
    const after = await p.evaluate(() => document.querySelectorAll(".ch.ok").length + (document.getElementById("next") ? 1 : 0));
    if (fresh && after > before) first++;
  }
  out.push({ qs, tries, tries2, first, sec: Math.round((Date.now() - t0) / 1000), qtexts: seen.map((s) => s.slice(0, 40)) });
  await p.close();
}
await b.close(); srv.close();
console.log(JSON.stringify(out));
