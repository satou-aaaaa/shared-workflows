#!/usr/bin/env node
// ゲームの「簡単すぎ・単調」を数で見る（Claude は使わない。どの AI でも人でも使える）。
// data.js（か gen.js）の make() で問題を作れるだけ作り、遊ぶ人が感じる「また同じ」「見ただけで分かる」を数える。
// 直すかどうかは数だけで決めない。手順は routines/game-fun.md（実際に遊んでから決める）。
//
// 使い方: node scripts/game-fun.mjs <ゲームのフォルダ> [...]   （△ は読んで判断。失敗にはしない）
//         node scripts/game-fun.mjs --json <フォルダ>         （数だけを JSON で）
//         node scripts/game-fun.mjs --gate <PR の前の data.js のあるフォルダ> <フォルダ>
//                                                              （ゲームの PR で、上級の重なり・数の真ん中・正解だけ長い偏りを「新しく持ち込んだ」ら落とす。game-qa.yml から。もとからあるものは落とさない）
//         node scripts/game-fun.mjs --self-test                （見分けられるかの検査。scripts/check.sh から）
// make() が無いゲーム（パズル・独自の作り）は数えられないので「遊んで見る」と出す。
//
// 考え方（出典は routines/game-fun.md）：
// - フロー：うでに対して手ごたえが低すぎると退屈になる（Chen 2007）→ 見ただけで当たる手がかりを数える
// - 間をあけた想起・交互の練習が身につく（Bjork & Bjork 2011）→ 同じ問題がすぐ戻る・種類が偏るのを数える
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const DAYS = 28;

// 目安（これを越えたら △）。根拠は routines/game-fun.md「目安の理由」
export const LIMITS = {
  repeat7: 0.2, // 今日の問題のうち、前の7日に出た問題と同じものの割合
  kindCover: 0.7, // 28日の今日の問題に出る種類の割合（これより低いと △）
  kindWidth: 5, // 1つの種類から30の種で作れるちがう問題の数（これより少ないと △）
  posBias: 0.5, // 正解がいつも同じ位置にある割合
  longest: 0.4, // 正解だけがいちばん長い割合（長さで当たる）
  fewOpts: 3, // 選び肢がこれより少ない問題（当てずっぽうで当たる）
  pool: 60, // 作れるちがう問題の数（これより少ないと、毎日遊ぶ人は2〜3週で全部見てしまう）
  midBias: 0.25, // 数の選び肢で、正解が大きさの真ん中（いちばん小さい・大きい以外）にある割合が、でたらめより何ポイント多いと △ か
  hardRepeat1: 0.15, // 上級の問題のうち、前の日の上級と同じ種類の割合
  cue: 0.3, // 手がかりの言葉を含む選び肢が正解の割合が、でたらめ（1/選び肢の数）よりこれ以上ずれたら △（2026-12-23 kabu-news：ただし・でも…の見出しの92%がひねり）
};
// 手がかりの言葉（答えを見ただけで教えてしまう言い回し）。足すときは根拠の出た言葉だけ
export const CUES = ["ただし", "でも", "だが", "しかし", "とは限らない", "必ず", "すべて", "絶対", "だけ", "いつでも", "どんな場合も"];
// 見本 [{ text, yes }]（yes＝正解・ひねりなどの当たり側）から、言葉ごとに「含むものの当たり率」を出す。
// base（全体の当たり率）より limit 以上ずれた言葉と数だけ返す（n が少ない言葉は数えない）。選び肢でも見出しでも使える（kabu-news の見出しの手がかり）
export function cueWords(samples, { cues = CUES, base, limit = LIMITS.cue, minN = 20 } = {}) {
  const b = base ?? (samples.length ? samples.filter((x) => x.yes).length / samples.length : 0);
  const out = [];
  for (const c of cues) {
    const hit = samples.filter((x) => String(x.text).includes(c));
    if (hit.length < minN) continue;
    const r = hit.filter((x) => x.yes).length / hit.length;
    if (Math.abs(r - b) > limit) out.push({ cue: c, n: hit.length, rate: r, base: b });
  }
  return out;
}

// あさってから28日を見る（直した決まりは先の日から入れ、過去の日の問題は変えないため。2026-11-30 前は 2026-11-01 からで、直した後も古い日を数えていた）
const FROM = Date.now() + 2 * 864e5;
const day = (i) => new Date(FROM + i * 864e5).toISOString().slice(0, 10);
const kindIds = (G) => (Array.isArray(G.KINDS) ? G.KINDS.map((k) => (k && typeof k === "object" ? k.id : k)).filter((x) => typeof x === "string") : []);
// 種類 k の問題を作る札（tag）。問題を BANK に全部持つゲーム（make("種類|番号")）は BANK の札をそのまま使う。
// 札を `${k}|fun0〜29` と決めつけると BANK 型は1問も作れず「作れるちがう問題が 0 通り」と出る（2026-12-22）
const tagsOf = (G, k) => {
  const bank = G.BANK && typeof G.BANK === "object" ? Object.keys(G.BANK).filter((t) => kindOf(t) === k) : [];
  return bank.length ? bank : Array.from({ length: 30 }, (_, s) => `${k}|fun${s}`);
};
let makeErrs = 0; // make() が出した例外の数（1つでもあれば「✓」と出さない。直した行で ReferenceError が出ても ✓ に見えた 2026-12-22）
const tryMake = (G, t, hard) => { try { const P = G.make(t, hard); return P && typeof P === "object" ? P : null; } catch { makeErrs++; return null; } };
// 選び肢の数（「約2.1万杯」→21000・「1,500」→1500）。数が1つだけ入った字でなければ NaN
function numOf(o) {
  if (typeof o === "number") return o;
  if (typeof o !== "string") return NaN;
  // 「G1」「G2」「L1」のような記号（格・等級の名前）は大きさではない。数と数えると、G1・G2・G3 の3つだけが数の組になり（リステッド・格なしは数でない）、真ん中ばかりと誤って出る（2026-12-25 jusho-kakuzuke：54/79）
  if (/^\s*[A-Za-zＡ-Ｚａ-ｚ]{1,3}[-‐]?\d{1,2}\s*$/.test(o)) return NaN;
  const ms = o.replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?万?/g);
  if (!ms || ms.length !== 1) return NaN;
  return ms[0].endsWith("万") ? parseFloat(ms[0]) * 1e4 : parseFloat(ms[0]);
}
// 問題の中身の印（種の写し tag と、並びの順を除く）
function key(P) {
  const { tag, ...b } = P;
  const opts = Array.isArray(b.opts) ? [...b.opts].map((o) => JSON.stringify(o)).sort() : null;
  return JSON.stringify({ ...b, opts });
}
const kindOf = (t) => String(t).split("|")[0];
const len = (o) => (typeof o === "string" ? o.length : JSON.stringify(o).length);

export function measure(G) {
  const kinds = kindIds(G);
  const m = { problems: 0, notes: [] };
  const daily = []; // 今日の問題（KINDS が無いゲームの手がかりも、これで数える）
  const add = (msg) => m.notes.push(msg);

  // 1. 今日の問題：前の7日と同じ問題・出る種類
  if (typeof G.dailyTags === "function") {
    const seen = []; let total = 0, rep = 0; const usedKinds = new Set();
    for (let i = 0; i < DAYS; i++) {
      let tags = []; try { tags = G.dailyTags(day(i)) || []; } catch {}
      const today = new Set();
      for (const t of tags) {
        const P = tryMake(G, t); if (!P) continue;
        total++; usedKinds.add(kindOf(t)); daily.push(P);
        const k = key(P);
        if (seen.slice(-7).some((s) => s.has(k))) rep++;
        today.add(k);
      }
      seen.push(today);
    }
    m.problems += total;
    m.repeat7 = total ? rep / total : 0;
    if (m.repeat7 > LIMITS.repeat7) add(`単調：今日の問題の ${pct(m.repeat7)} が前の7日に出た問題と同じ（目安 ${pct(LIMITS.repeat7)} 以下）`);
    if (kinds.length) {
      m.kindCover = kinds.filter((k) => usedKinds.has(k)).length / kinds.length;
      if (m.kindCover < LIMITS.kindCover) add(`単調：28日の今日の問題に出る種類が ${pct(m.kindCover)}（${kinds.length} 種類のうち。目安 ${pct(LIMITS.kindCover)} 以上）`);
    }
  }

  // 2. 種類ごとのはば（練習・とことんで同じ問題ばかりにならないか）
  const all = [];
  m.narrow = [];
  for (const k of kinds) {
    const ks = new Set();
    for (const t of tagsOf(G, k)) { const P = tryMake(G, t); if (P) { ks.add(key(P)); all.push(P); } }
    if (ks.size && ks.size < LIMITS.kindWidth) m.narrow.push(`${k}（${ks.size} 通り）`);
  }
  m.problems += all.length;
  m.pool = new Set(all.map(key)).size;
  if (kinds.length && m.pool < LIMITS.pool) add(`単調：作れるちがう問題が ${m.pool} 通り（目安 ${LIMITS.pool} 以上。毎日遊ぶ人はすぐ全部見る）`);
  if (m.narrow.length) add(`単調：30回作っても ${LIMITS.kindWidth} 通りに満たない種類 ${m.narrow.slice(0, 6).join("・")}`);

  // 3. 見ただけで当たる手がかり（正解の位置・正解だけ長い・選び肢が少ない）
  const qs = [...all, ...daily].filter((P) => Array.isArray(P.opts) && P.opts.length > 1 && P.ans !== undefined);
  if (qs.length) {
    const pos = new Map(); let longest = 0, few = 0;
    const byType = new Map(); // 問いの種類（type・なければ問いの字）ごとの「正解だけ長い」。全体では目安以下でも、1つの種類が長さで当たることがある
    for (const P of qs) {
      const at = typeof P.ans === "number" && !P.opts.includes(P.ans) ? P.ans : P.opts.findIndex((o) => JSON.stringify(o) === JSON.stringify(P.ans));
      if (at < 0) continue;
      pos.set(at, (pos.get(at) || 0) + 1);
      const L = P.opts.map(len), others = L.filter((_, i) => i !== at);
      const ty = String(P.type ?? P.q ?? ""), bt = byType.get(ty) || [0, 0];
      if (L[at] > Math.max(...others)) longest++;
      if (P.opts.length >= 3) { bt[0]++; if (L[at] > Math.max(...others)) bt[1]++; byType.set(ty, bt); } // 2択は長さの差が当て推量（50%）と変わらない
      if (P.opts.length < LIMITS.fewOpts) few++;
    }
    const n = [...pos.values()].reduce((a, b) => a + b, 0) || 1;
    const [topAt, topN] = [...pos.entries()].sort((a, b) => b[1] - a[1])[0] || [0, 0];
    m.posBias = topN / n; m.longest = longest / n; m.fewOpts = few / n;
    if (m.posBias > LIMITS.posBias && n >= 10) add(`簡単すぎ：正解の ${pct(m.posBias)} が ${topAt + 1} 番目（並べ替えていない？）`);
    if (m.longest > LIMITS.longest) add(`簡単すぎ：正解だけがいちばん長い問題が ${pct(m.longest)}（長さで当たる。目安 ${pct(LIMITS.longest)} 以下）`);
    m.longType = [...byType.entries()].filter(([, [n, l]]) => n >= 10 && l / n > LIMITS.longest).map(([t, [n, l]]) => `${t.slice(0, 20)}（${l}/${n}）`);
    if (m.longest <= LIMITS.longest && m.longType.length) add(`簡単すぎ：正解だけがいちばん長い問いの種類 ${m.longType.slice(0, 4).join("・")}（長い選び肢を選べば当たる）`);
    // 数の選び肢で、正解が大きさの真ん中ばかり（倍・1/倍のまちがいを同じ数ずつ作ると起きる。2026-11-30 雨をプールで数える：真ん中を選ぶだけで 3択64%・4択91%）
    const mid = new Map(); // 選び肢の数 → [問題の数, 真ん中の数]
    for (const P of qs) {
      if (P.opts.length < 3) continue;
      const v = P.opts.map(numOf), a = numOf(P.ans);
      if (v.some(isNaN) || isNaN(a) || new Set(v).size !== v.length || !v.includes(a)) continue;
      const r = [...v].sort((x, y) => x - y).indexOf(a), c = mid.get(v.length) || [0, 0];
      c[0]++; if (r > 0 && r < v.length - 1) c[1]++; mid.set(v.length, c);
    }
    m.midBias = [...mid.entries()].filter(([k, [n, x]]) => n >= 20 && x / n - (k - 2) / k > LIMITS.midBias).map(([k, [n, x]]) => `${k}択 ${x}/${n}（でたらめなら ${pct((k - 2) / k)}）`);
    if (m.midBias.length) add(`簡単すぎ：数の選び肢で、正解が大きさの真ん中にある ${m.midBias.join("・")}（真ん中を選べば当たる）`);
    // 手がかりの言葉・行数：ある言葉を含む選び肢ばかりが正解（または不正解）、行の多い選び肢だけが正解、なら見ただけで当たる
    const cs = [], chance = []; let lines = 0, linesHit = 0;
    for (const P of qs) {
      const at = typeof P.ans === "number" && !P.opts.includes(P.ans) ? P.ans : P.opts.findIndex((o) => JSON.stringify(o) === JSON.stringify(P.ans));
      if (at < 0 || P.opts.length < 3) continue;
      P.opts.forEach((o, i) => { cs.push({ text: typeof o === "string" ? o : "", yes: i === at }); });
      chance.push(1 / P.opts.length);
      const L = P.opts.map((o) => (typeof o === "string" ? o.split("\n").length : 1)), mx = Math.max(...L);
      if (mx > 1 && L.filter((x) => x === mx).length === 1) { lines++; if (L[at] === mx) linesHit++; }
    }
    if (cs.length) {
      const base = chance.reduce((a, b) => a + b, 0) / chance.length;
      m.cue = cueWords(cs, { base });
      if (m.cue.length) add(`簡単すぎ：${m.cue.slice(0, 3).map((c) => `「${c.cue}」を含む選び肢の ${pct(c.rate)} が正解（${c.n} 件・でたらめなら ${pct(c.base)}）`).join("・")}（言葉で当たる）`);
    }
    m.lineCue = lines >= 20 ? linesHit / lines : 0;
    if (m.lineCue > LIMITS.longest + 0.3) add(`簡単すぎ：行がいちばん多い選び肢が正解の問題が ${pct(m.lineCue)}（${linesHit}/${lines}。行数で当たる）`);
    if (m.fewOpts > 0.5) add(`簡単すぎ：選び肢が ${LIMITS.fewOpts - 1} つ以下の問題が ${pct(m.fewOpts)}（当てずっぽうで半分当たる）`);
  }

  // 4. 上級が通常より難しいか（問題が lv＝段階を持つゲームだけ。上級は「難しい種類から・ヒント無し」が多いので、lv の平均で比べる）
  if (typeof G.hardTags === "function" && typeof G.dailyTags === "function") {
    const avg = (fn) => { let s = 0, n = 0; for (let i = 0; i < DAYS; i++) { let tags = []; try { tags = fn(day(i)) || []; } catch {} for (const t of tags) { const P = tryMake(G, t, fn === G.hardTags); if (P && typeof P.lv === "number") { s += P.lv; n++; } } } return n ? s / n : null; };
    const h = avg(G.hardTags), d = avg(G.dailyTags);
    if (h !== null && d !== null) {
      m.hardLv = h; m.dailyLv = d;
      if (h <= d) add(`簡単すぎ：上級の問題の段階（lv の平均 ${h.toFixed(2)}）が今日の問題（${d.toFixed(2)}）より高くない`);
    }
    // 上級が前の日の上級と同じ種類（むずかしい種類が少ないと毎日の上級で同じ問いが続く。2026-11-30 暑さ指数を計算：23%）
    let prev = null, rep1 = 0, n1 = 0, per = 0; const hk = new Set();
    for (let i = 0; i < DAYS; i++) {
      let ks = []; try { ks = (G.hardTags(day(i)) || []).map((t) => (typeof G.kindOfTag === "function" ? G.kindOfTag(t) : kindOf(t))); } catch {} // 上級の種類を札の中身で決めるゲーム（rekishi-narabe：札は「3|id.id.id」で種類が1つに見える）は G.kindOfTag を使って数える
      if (prev) for (const k of ks) { n1++; if (prev.has(k)) rep1++; }
      ks.forEach((k) => hk.add(k)); per = Math.max(per, new Set(ks).size);
      prev = new Set(ks);
    }
    m.hardRepeat1 = n1 ? rep1 / n1 : 0;
    // 1日に per 種類を出すのに、28日で出る種類が per×2 より少ないと、前の日を避けても必ず重なる（2026-12-22 上級が前の日と同じ種類 63%：5種類から3つ）
    m.hardKinds = hk.size; m.hardPerDay = per;
    const cannot = per > 0 && hk.size < per * 2;
    if (m.hardRepeat1 > LIMITS.hardRepeat1) add(`単調：上級の問題の ${pct(m.hardRepeat1)} が前の日の上級と同じ種類（目安 ${pct(LIMITS.hardRepeat1)} 以下）${cannot ? `。上級に出る種類が ${hk.size} しか無く、1日 ${per} 種類を出すので、前の日を避けても必ず重なる（${per * 2} 種類以上にするか、template/parts/data/hardPick.js で足りない分を易しい段階から足す）` : ""}`);
  } else if (kinds.length && typeof G.dailyTags === "function") {
    add("手ごたえ：上級（hardTags）が無い。慣れた人の次の目標があるか遊んで見る");
  }
  return m;
}
const pct = (x) => `${Math.round(x * 100)}%`;

// make() が無く、game.js が dailyList(日付)・mainOf(問題) を持つゲーム（暑さ指数よみの形）：今日の問題の主役が前の7日と重なる割合だけ数える
// （2026-11-23 atsusa-shisu は make() が無く「遊んで見る」になり、主役の重なり 36% を見逃していた）
export function measureList(G, from = Date.now()) {
  const m = { problems: 0, notes: [] };
  const dayAt = (i) => new Date(from + (i + 2) * 864e5).toISOString().slice(0, 10); // あさってから28日（直した決まりが入るのは先の日から。過去の日は変えないため）
  const seen = []; let rep = 0;
  for (let i = 0; i < DAYS; i++) {
    let mains = []; try { mains = (G.dailyList(dayAt(i)) || []).map((q) => JSON.stringify(G.mainOf(q))); } catch {}
    for (const x of mains) { m.problems++; if (seen.slice(-7).some((s) => s.has(x))) rep++; }
    seen.push(new Set(mains));
  }
  m.repeat7 = m.problems ? rep / m.problems : 0;
  if (m.repeat7 > LIMITS.repeat7) m.notes.push(`単調：今日の問題の主役の ${pct(m.repeat7)} が前の7日の主役と同じ（目安 ${pct(LIMITS.repeat7)} 以下）`);
  return m;
}

function load(dir) {
  const src = ["data.js", "gen.js"].map((x) => path.resolve(dir, x)).find(existsSync);
  try { return src ? require(src) : null; } catch { return null; }
}
function loadList(dir) {
  const src = path.resolve(dir, "game.js");
  try { const G = existsSync(src) ? require(src) : null; return G && typeof G.dailyList === "function" && typeof G.mainOf === "function" ? G : null; } catch { return null; }
}

function selfTest() {
  let fails = 0;
  const ok = (cond, msg) => { if (!cond) { fails++; console.error(`✗ self-test: ${msg}`); } };
  // 良い見本：毎日ちがう問題・正解の位置がばらける・長さがそろう・上級は選び肢が多い
  const good = {
    KINDS: [{ id: "a" }, { id: "b" }, { id: "c" }],
    dailyTags: (d) => ["a", "b", "c"].map((k) => `${k}|${d}`),
    hardTags: (d) => [`${Math.round(Date.parse(d) / 864e5) % 2 ? "b" : "c"}|${d}|h`], // 上級は日ごとに種類を変える
    make: (t, hard) => {
      let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const opts = ["いち", "にい", "さん", "よん", hard ? "ごお" : null].filter(Boolean);
      const at = h % opts.length;
      return { tag: t, q: `問${h % 997}`, opts, ans: opts[at], lv: kindOf(t) === "a" ? 1 : 2 };
    },
  };
  const g = measure(good);
  ok(g.notes.length === 0, `良い見本に △ が出た: ${g.notes.join(" / ")}`);
  // 悪い見本：毎日同じ・正解がいつも1番目でいちばん長い・種類 b は出ない・上級が同じ
  const bad = {
    KINDS: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
    dailyTags: (d) => [`a|${d}`],
    hardTags: (d) => [`a|${d}`],
    make: (t) => ({ tag: t, q: "同じ問い", opts: ["いちばん長い正解の選び肢", "短い"], ans: "いちばん長い正解の選び肢", lv: 1 }),
  };
  const b = measure(bad).notes.join("\n");
  for (const want of ["前の7日", "出る種類", "通りに満たない", "番目", "いちばん長い", "当てずっぽう", "上級の問題の段階", "前の日の上級"]) ok(b.includes(want), `悪い見本で「${want}」を見つけられない`);
  // 上級の種類：5種類から毎日3つをでたらめに選ぶと前の日と6割重なる。回して選べば（hardPick）重ならない（2026-12-22）
  const hardOf = (pickKinds) => ({
    KINDS: ["a", "b", "c", "d", "e", "x"].map((id, i) => ({ id, lv: i < 5 ? 2 : 1 })),
    dailyTags: (d) => [`x|${d}`],
    hardTags: (d) => pickKinds(d).map((k, i) => `${k}|${d}:h${i}`),
    make: (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const o = ["いち", "にい", "さん", "よん"]; return { tag: t, q: `問${h}`, opts: o, ans: o[h % 4], lv: kindOf(t) === "x" ? 1 : 2 }; },
  });
  const five = ["a", "b", "c", "d", "e"], dayNo = (d) => Math.floor(Date.parse(d) / 864e5);
  const shuf = (d) => five.map((k, i) => [k, (dayNo(d) * 7919 + i * 104729) % 31]).sort((x, y) => x[1] - y[1]).map((x) => x[0]).slice(0, 3);
  const rotate = (d) => { const p = [...five, "x"]; return [0, 1, 2].map((i) => p[(dayNo(d) * 3 + i) % 6]); };
  // 上級の種類が札の頭の数字しか無いゲーム（rekishi-narabe：札は「3|id.id」）は、G.kindOfTag（いちばん古い札の時代のまとまり）で数える。あると前の日と重ならないのに △ が出ない（2026-12-22）
  const groupG = { ...hardOf(rotate), hardTags: (d) => [`3|${dayNo(d) % 2 ? "a" : "b"}1.z2`], kindOfTag: (t) => String(t).split("|")[1][0] };
  ok(!measure(groupG).notes.join("").includes("前の日の上級"), "種類を kindOfTag で決める上級に、重ならないのに △ が出た");
  ok(measure({ ...groupG, kindOfTag: undefined }).notes.join("").includes("前の日の上級"), "kindOfTag が無いと、札の頭が同じ上級を同じ種類と数えない");
  const hb = measure(hardOf(shuf)).notes.join("");
  ok(hb.includes("前の日の上級") && hb.includes("必ず重なる"), "5種類から3つ選ぶ上級が、前の日と必ず重なると分からない");
  ok(!measure(hardOf(rotate)).notes.join("").includes("前の日の上級"), "回して選ぶ上級に △ が出た");
  // 問題を BANK に持ち make("種類|番号") で作るゲームも数える（札を fun0〜29 と決めつけると 0 通りと出た。2026-12-22）
  const bankG = {
    KINDS: [{ id: "a" }, { id: "b" }],
    BANK: Object.fromEntries(["a", "b"].flatMap((k) => Array.from({ length: 40 }, (_, i) => [`${k}|${i}`, { k, i }]))),
    make(t) { const q = this.BANK[t]; if (!q) return null; const o = ["いち", "にい", "さん", "よん"]; return { tag: t, q: `問${q.k}${q.i}`, opts: o, ans: o[q.i % 4] }; },
  };
  const bm = measure({ ...bankG, make: bankG.make.bind(bankG) });
  ok(bm.pool === 80, `BANK 型で作れるちがう問題を数えられない（${bm.pool} 通り。80 のはず）`);
  ok(!bm.notes.join("").includes("通り（目安"), "BANK 型の見本に「作れるちがう問題が少ない」が出た");
  // 種類が混ざると全体では目安以下でも、1つの種類だけ長さで当たる（2026-11-21 悪質商法みやぶりの「どうする？」が 29/44）
  const mixed = {
    KINDS: [{ id: "a" }, { id: "b" }, { id: "c" }],
    make: (t) => {
      let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const k = kindOf(t);
      const opts = k === "a" ? ["とても長い正解の選び肢", "短い", "みじかい"] : ["いち", "にい", "さん"];
      return { tag: t, type: k, q: `問${h % 997}`, opts, ans: k === "a" ? 0 : h % 3 };
    },
  };
  ok(measure(mixed).notes.join("").includes("問いの種類"), "1つの種類だけ長さで当たるのを見つけられない");
  // 数の選び肢：正解の上と下に同じ数のまちがいを作ると、正解がいつも真ん中になる（2026-11-30 雨をプールで数える）
  const numOpts = (up) => ({
    KINDS: [{ id: "n" }],
    make: (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const x = 10 + (h % 90); const v = up ? [x, x * 10, x * 100] : [[x, x * 10, x * 100], [x / 10, x, x * 10], [x / 100, x / 10, x]][h % 3]; const ans = up ? x : x; return { tag: t, q: `問${h % 997}`, opts: up ? [`約${x * 10}杯`, `約${x}杯`, `約${x / 10}杯`].sort() : v.map((y) => `約${y}杯`).sort(), ans: `約${up ? x : x}杯` }; },
  });
  ok(measure(numOpts(true)).notes.join("").includes("大きさの真ん中"), "正解がいつも大きさの真ん中なのを見つけられない");
  ok(!measure(numOpts(false)).notes.join("").includes("大きさの真ん中"), "正解の大きさの順がばらけているのに △ が出た");
  // 格の名前（G1・G2・G3）は数として数えない：3択の格の選び肢で、リステッドが数でないために G1〜G3 の組だけが数えられ、真ん中ばかりと出た（2026-12-25 jusho-kakuzuke）
  ok(Number.isNaN(numOf("G2")) && Number.isNaN(numOf("L1")) && numOf("約2.1万杯") === 21000 && numOf("1,500") === 1500 && numOf("3つ") === 3, "numOf：格の名前を数にしている／ふつうの数を読めない");
  const gradeG = {
    KINDS: [{ id: "g" }],
    make: (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const G = ["G1", "G2", "G3", "リステッド", "格なし"], g = h % 3; return { tag: t, q: `問${h % 997}`, opts: G.slice(0, 3), ans: G[g === 0 ? 1 : g] }; },
  };
  ok(!measure(gradeG).notes.join("").includes("大きさの真ん中"), "格の名前（G1〜G3）を数と数えて、真ん中の △ が出た");
  // 手がかりの言葉・行数：「ただし」の選び肢がいつも正解／行が多い選び肢がいつも正解、を見つける（2026-12-23）
  const cueG = (rich) => ({
    KINDS: [{ id: "c" }],
    make: (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const at = h % 3, o = ["あ", "い", "う"].map((x, i) => rich && i === at ? `${x}（ただし条件つき）` + "\nつづき" : `${x}${h % 7}`); return { tag: t, q: `問${h}`, opts: o, ans: at }; },
  });
  const cn = measure(cueG(true)).notes.join("");
  ok(cn.includes("ただし") && cn.includes("行がいちばん多い"), "言葉・行数の手がかりを見つけられない");
  ok(!measure(cueG(false)).notes.join("").match(/ただし|行がいちばん多い/), "手がかりの無い見本に △ が出た");
  ok(cueWords([...Array(100)].map((_, i) => ({ text: i < 25 ? "ただし" : "x", yes: i < 25 }))).length === 1 && cueWords([...Array(100)].map((_, i) => ({ text: i < 25 ? "ただし" : "x", yes: i % 4 === 0 }))).length === 0, "cueWords が言葉の偏りを見分けられない");
  // PR の門：新しく持ち込んだ偏りだけ落とす（もとからあるものは落とさない）
  ok(gate(numOpts(false), numOpts(true)).length === 1 && gate(numOpts(false), numOpts(true))[0].startsWith("大きさの真ん中"), "真ん中の偏りを新しく持ち込んだのに門が通した");
  ok(gate(numOpts(true), numOpts(true)).length === 0 && gate(numOpts(false), numOpts(false)).length === 0, "もとからある偏り・偏りの無いものを門が落とした");
  ok(gate(null, numOpts(false)).length === 0, "偏りの無い新作を門が落とした");
  // make() が無く dailyList・mainOf で作るゲーム：主役を回すなら ✓、前の日の主役をすぐ出すなら △
  const n0 = (d) => Math.round((Date.parse(d) - Date.parse("2026-01-01")) / 864e5);
  const rot = { dailyList: (d) => [0, 1, 2, 3, 4].map((j) => ({ t: (n0(d) * 5 + j) % 45 })), mainOf: (q) => q.t };
  const stay = { dailyList: (d) => [0, 1, 2, 3, 4].map((j) => ({ t: (n0(d) * 2 + j) % 45 })), mainOf: (q) => q.t };
  ok(measureList(rot).notes.length === 0 && measureList(rot).problems > 0, "主役を回すゲームに △ が出た");
  ok(measureList(stay).notes.join("").includes("前の7日の主役"), "前の日の主役をすぐ出すゲームを見つけられない");
  console.log(fails ? `✗ game-fun の self-test が ${fails} 件落ちた` : "✓ game-fun の self-test が通った");
  process.exit(fails ? 1 : 0);
}

const args = process.argv.slice(2);
// ゲームの PR の門：直した偏りが戻る・新作が最初から偏るのを止める（2026-12-22 4組が36本で直した3種類。検査をゆるめず、PR で新しく持ち込んだものだけ落とす）
const GATE = [["前の日の上級", /前の日の上級/], ["大きさの真ん中", /大きさの真ん中/], ["正解だけがいちばん長い", /正解だけがいちばん長い/]];
export function gate(baseG, headG) {
  const notes = (G) => (G && typeof G.make === "function" ? measure(G).notes : []);
  const before = notes(baseG), after = notes(headG);
  return GATE.filter(([, re]) => after.some((n) => re.test(n)) && !before.some((n) => re.test(n))).map(([id, re]) => `${id}：${after.find((n) => re.test(n))}`);
}
if (args[0] === "--gate") {
  const [baseDir, dir] = args.slice(1);
  if (!dir) { console.error("使い方: node scripts/game-fun.mjs --gate <前の data.js のフォルダ> <フォルダ>"); process.exit(2); }
  const head = load(dir);
  if (!head || typeof head.make !== "function") { console.log("make() が無いので偏りの門は見ない（遊んで見る）"); process.exit(0); }
  const bad = gate(load(baseDir), head);
  for (const b of bad) console.log(`::error::この PR で持ち込んだ偏り ${b}（直し方は routines/game-fun.md「直すもの」の表）`);
  if (bad.length) process.exit(1);
  console.log("✓ 上級の重なり・数の真ん中・正解だけ長い偏りを、新しく持ち込んでいない");
  process.exit(0);
}
if (args[0] === "--self-test") selfTest();
else {
  const json = args[0] === "--json";
  const dirs = json ? args.slice(1) : args;
  if (!dirs.length) { console.error("使い方: node scripts/game-fun.mjs [--json] <ゲームのフォルダ> [...]"); process.exit(2); }
  const out = [];
  for (const d of dirs) {
    const name = path.basename(path.resolve(d));
    const G = load(d);
    const L = (!G || typeof G.make !== "function") && loadList(d);
    if (L) {
      const m = measureList(L);
      out.push({ name, make: false, list: true, ...m });
      if (!json) { console.log(`${m.notes.length ? "△" : "✓"} ${name}: make() は無いので今日の問題の主役 ${m.problems} 個だけ見た（ほかは遊んで見る）`); for (const n of m.notes) console.log(`  △ ${n}`); }
      continue;
    }
    if (!G || typeof G.make !== "function") { out.push({ name, make: false }); if (!json) console.log(`- ${name}: make() が無いので数えられない（遊んで見る）`); continue; }
    makeErrs = 0;
    const m = measure(G);
    if (makeErrs) m.notes.push(`make() が例外を出している（${makeErrs} 回。壊れた問題は数えられていないので、✓ でも信用できない。node で make() を回して直す）`);
    // make() はあっても、札（tag）で問題を作らないゲーム（パズルなど make(seed, 大きさ)）は1問も作れない。✓ と出さない
    if (!m.problems) { out.push({ name, make: false }); if (!json) console.log(`- ${name}: make() で問題を作れなかった（札で作らないゲーム）。遊んで見る`); continue; }
    out.push({ name, make: true, ...m });
    if (!json) {
      console.log(`${m.notes.length ? "△" : "✓"} ${name}: 問題 ${m.problems} 個を見た・読んで判断 ${m.notes.length}`);
      for (const n of m.notes) console.log(`  △ ${n}`);
    }
  }
  if (json) console.log(JSON.stringify(out, null, 1));
}
