// 部品（template/parts/）の検査。check.sh・Lint から呼ぶ。
// 見るもの: 部品が JavaScript として読める・決まった乱数が今までと同じ数を出す（日替わりの問題が全員・全ゲームで変わらない）・
//           migrateParts が1字も同じ関数にだけ印を付け、印を外すと元どおり・何度かけても同じ・形のちがう関数は触らない。
// きっかけ: incidents/2026-11-27-parts-hand-copied.md
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTS, partBody, partOld, migrateParts } from './sync-template.mjs';
import { rotate, rotateQa, rotateAgents, fromOf } from './hard-rotate.mjs';

const T = join(dirname(fileURLToPath(import.meta.url)), '..', 'template', 'parts');
const errors = [];
const ok = (name, cond) => { if (!cond) errors.push(name); };

for (const [kind, names] of Object.entries(PARTS)) for (const n of names) {
  const src = readFileSync(join(T, kind, `${n}.js`), 'utf8');
  let parsed = true;
  try { new Function(src); } catch (e) { parsed = false; }
  ok(`template/parts/${kind}/${n}.js が JavaScript として読める`, parsed);
  ok(`template/parts/${kind}/${n}.js が ${n} を決める`, new RegExp(`^(?:function\\s+${n}\\s*\\(|const\\s+${n}\\s*=)`).test(src));
  ok(`template/parts/${kind}/${n}.js に印（part:）が入っていない`, !/part:\w+:(begin|end)/.test(src));
}

// 決まった乱数：今までと同じ数を出す（変えると、その日の問題がゲームを開き直すたびに・人ごとに変わる）
{
  const src = PARTS.data.map((n) => partBody('data', n)).join('\n');
  const f = new Function(`${src}\nreturn { rng, seedOf, shuffle, pickN, ri, hardPick, wrongByRank, freshTag, wrongByNum, lenFix };`)();
  const R = f.rng(f.seedOf('day2026-11-27'));
  ok('seedOf("day2026-11-27") が 2664552880', f.seedOf('day2026-11-27') === 2664552880);
  ok('rng が今までと同じ数を出す', [R(), R(), R()].map((x) => x.toFixed(12)).join(',') === '0.468376626726,0.134635089664,0.560757568339');
  ok('shuffle・pickN が今までと同じ並びを出す', JSON.stringify(f.shuffle(f.rng(42), [1, 2, 3, 4, 5, 6, 7])) === '[4,2,1,6,7,3,5]' && JSON.stringify(f.pickN(f.rng(7), ['a', 'b', 'c', 'd'], 2)) === '["c","b"]');
  // 上級の種類の選び方（2026-12-22 上級が前の日と同じ種類 63%）：前の日と重ならず、種類が足りなければ extra で足し、何日たっても同じ日は同じ
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.parse('2026-12-24') + i * 864e5).toISOString().slice(0, 10));
  const hp = (pool, extra) => days.map((d) => f.hardPick(d, pool, extra, 3));
  const noRepeat = (L) => L.every((x, i) => !i || x.every((k) => !L[i - 1].includes(k)) && new Set(x).size === x.length);
  ok('hardPick：5種類から3つ出しても、足す種類を使えば前の日と重ならない', noRepeat(hp(['a', 'b', 'c', 'd', 'e'], ['x', 'y'])));
  ok('hardPick：6種類以上なら足さずに前の日と重ならない', [6, 7, 9, 14].every((k) => noRepeat(hp(Array.from({ length: k }, (_, i) => `k${i}`), []))));
  // 数の選び肢（2026-12-22 正解がいつも大きさの真ん中）：正解より小さい選び肢の数が一様で、同じ種は同じ答え
  {
    const pool = [10, 20, 30, 40, 50, 60, 70, 80], cnt = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) { const w = f.wrongByRank(f.rng(i + 1), 45, pool, 3); cnt[w.filter((v) => v < 45).length]++; }
    ok('wrongByRank：正解より小さい選び肢の数（0〜3）がほぼ一様', cnt.every((c) => c > 800 && c < 1200));
    ok('wrongByRank：同じ種なら同じ答え', JSON.stringify(f.wrongByRank(f.rng(5), 45, pool, 3)) === JSON.stringify(f.wrongByRank(f.rng(5), 45, pool, 3)));
    ok('wrongByRank：上が2つしか無いとき、小さい側を足して3つ出す', [...Array(200)].every((_, i) => { const w = f.wrongByRank(f.rng(i), 70, [10, 20, 30, 40, 80, 90], 3); return w.length === 3 && new Set(w).size === 3 && !w.includes(70); }));
    ok('wrongByRank：候補が足りなければある分だけ返す', f.wrongByRank(f.rng(1), 5, [1, 9], 3).length === 2);
    ok('freshTag：日付の無い問い（練習）と指定日以降は新しい作り、過去の日は前のまま', f.freshTag('k|', '2026-12-24') && f.freshTag('k|2026-12-24:d0', '2026-12-24') && !f.freshTag('k|2026-12-23:d0', '2026-12-24'));
  }
  // 数が入った文字の選び肢（「明治9年」「3つのとき」）：数の大きさで同じ割合に分け、数にならない候補があれば今までどおり引く（2026-12-22 kaireki-yomi・menzei-ikura の真ん中）
  {
    const ws = ['明治5年', '明治6年', '明治7年', '明治12年', '明治22年', '明治31年'], cnt = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) { const w = f.wrongByNum(f.rng(i + 1), '明治9年', ws, 3); cnt[w.filter((x) => Number(x.match(/\d+/)[0]) < 9).length]++; if (w.includes('明治9年') || new Set(w).size !== 3) cnt[0] -= 9999; }
    ok('wrongByNum：正解より小さい選び肢の数（0〜3）がほぼ一様で、正解を含まず重ならない', cnt.every((c) => c > 700 && c < 1300), cnt.join());
    ok('wrongByNum：数にならない候補（文）が混じるときは pickN と同じ', JSON.stringify(f.wrongByNum(f.rng(3), 'いちご', ['みかん', 'りんご', 'もも', 'ぶどう'], 3)) === JSON.stringify(f.pickN(f.rng(3), ['みかん', 'りんご', 'もも', 'ぶどう'], 3)));
    ok('wrongByNum：同じ種なら同じ答え', JSON.stringify(f.wrongByNum(f.rng(9), '3年', ['1年', '5年', '10年', '20年'], 3)) === JSON.stringify(f.wrongByNum(f.rng(9), '3年', ['1年', '5年', '10年', '20年'], 3)));
  }
  // 文の選び肢（2026-12-22 正解だけがいちばん長い 242/308）：正解と同じかそれより長いまちがいを、選び肢の数に応じた割合で入れる
  {
    const ans = 'こたえはながい文', ws = ['みじかい', 'ふつうの', 'みじかいけど少しだけ長い', 'こたえよりながいまちがいの文です'];
    let strict = 0; const N = 4000;
    for (let i = 0; i < N; i++) { const ds = f.pickN(f.rng(i + 1), ws.slice(0, 2), 2), out = f.lenFix(f.rng(i + 7), ans, ws, ds); if (out.length !== 2 || new Set(out).size !== 2 || out.includes(ans)) strict -= N; if (out.every((o) => [...o].length < [...ans].length)) strict++; }
    ok('lenFix：正解だけがいちばん長い割合が、でたらめ（1/選び肢の数）に近い', strict / N > 0.25 && strict / N < 0.42, String(strict / N));
    ok('lenFix：長いまちがいが候補に無ければそのまま', JSON.stringify(f.lenFix(f.rng(1), 'あいうえおかき', ['あ', 'い', 'う'], ['あ', 'い'])) === '["あ","い"]');
  }
  ok('hardPick：同じ日・同じ引数なら同じ答え（日替わりが人ごとに変わらない）', JSON.stringify(f.hardPick('2026-12-24', ['a', 'b', 'c', 'd', 'e', 'f'], [], 3)) === JSON.stringify(f.hardPick('2026-12-24', ['f', 'e', 'd', 'c', 'b', 'a'], [], 3)));
}

// hard-rotate：ひな形のまま（でたらめに3つ引く）の data.js を hardPick に直し、直したあとは何度かけても同じ・過去の日は前のまま
{
  const mini = `(function (root) {
  const KINDS = ["a", "b", "c", "d", "e", "x", "y", "p", "q"].map((id, i) => ({ id, lv: i < 5 ? 2 : i < 7 ? 1 : 0 }));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);
  // part:seedOf:begin
  ${partBody('data', 'seedOf')}
  // part:seedOf:end
  // part:rng:begin
  ${partBody('data', 'rng')}
  // part:rng:end
  // part:ri:begin
  ${partBody('data', 'ri')}
  // part:ri:end
  // part:shuffle:begin
  ${partBody('data', 'shuffle')}
  // part:shuffle:end
  // part:pickN:begin
  ${partBody('data', 'pickN')}
  // part:pickN:end
  // 今日の5問（やさしい2・ふつう2・むずかしい1）。種類は重ねない
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => \`\${id}|\${date}:d\${i}\`);
  }
  function hardTags(date) {
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => \`\${id}|\${date}:h\${i}\`);
  }
  root.T = { dailyTags, hardTags };
})(globalThis);`;
  const r = rotate(mini);
  ok('hard-rotate：ひな形のままの data.js を直せる', r.state === 'ok');
  ok('hard-rotate：直したあとは「もう直してある」と分かる', r.state === 'ok' && rotate(r.out).state === 'done');
  ok('hard-rotate：ひな形とちがう形は触らない', rotate('function hardTags(d){return []}').state === 'manual');
  ok('hard-rotate：QA が 2027-01-01 の上級を固定していれば、切り替えはその翌日（2027-01-02）。固定が無ければ 2026-12-24', fromOf('  const snap = ["2026-11-24", "2026-11-25", "2027-01-01"].map((d) => 1);') === '2027-01-02' && fromOf('const x = 1;') === '2026-12-24' && fromOf('  const snap = ["2026-11-24"].map((d) => 1);') === '2026-12-24');
  ok('hard-rotate：切り替えの日を変えると data.js にその日が入る', rotate('x', '2027-01-02').state === 'manual' && !/2026-12-24/.test(rotateAgents('# A\n', '2027-01-02')));
  {
    const qa = '  const bad = [], cover = new Set(); let sameAsPrev = 0, prev = "";\n    if (hl.length !== 3 || new Set(hk).size !== 3 || hk.some((k) => G.BY[k].lv !== 2) || hk.includes(dk[4])) bad.push(d + " 上級");\n';
    const q = rotateQa(qa);
    ok('hard-rotate：QA の上級の検査を、前の日と重ならない形に直せる', q !== null && q.includes('prevHk.some') && q.includes('prevHk = hk;') && rotateQa(q) === null);
    ok('hard-rotate：ちがう形の QA は触らない', rotateQa('const x = 1;') === null);
    const ag = rotateAgents('# AGENTS\n\n- 決まり\n');
    ok('hard-rotate：AGENTS.md に1行足し、2回目は足さない', ag.includes('hardPick') && rotateAgents(ag) === null);
  }
  if (r.state === 'ok') {
    const run = (code) => { globalThis.T = undefined; new Function(code)(); return globalThis.T; };
    const A = run(mini), B = run(r.out), day = (n) => new Date(Date.parse('2026-12-24') + n * 864e5).toISOString().slice(0, 10);
    ok('hard-rotate：過去の日（2026-12-23 まで）の上級は直す前と同じ', ['2026-12-01', '2026-12-23'].every((d) => JSON.stringify(A.hardTags(d)) === JSON.stringify(B.hardTags(d))));
    let rep = 0; for (let i = 1; i < 40; i++) { const p = B.hardTags(day(i - 1)).map((t) => t.split('|')[0]); rep += B.hardTags(day(i)).filter((t) => p.includes(t.split('|')[0])).length; }
    ok('hard-rotate：直したあとは前の日と同じ種類が出ない', rep === 0);
    ok('hard-rotate：今日のむずかしい1問は上級の3種類のほかから選ぶ', Array.from({ length: 40 }, (_, i) => day(i)).every((d) => !B.hardTags(d).map((t) => t.split('|')[0]).includes(B.dailyTags(d)[4].split('|')[0])));
  }
}

// migrateParts
{
  const data = ['(function () {', ...PARTS.data.map((n) => `  ${partBody('data', n)}`), '  const other = (x) => x;', '})();', ''].join('\n');
  const m = migrateParts(data, 'data');
  const strip = (t) => t.replace(/[ \t]*\/\/ part:\w+:(?:begin[^\n]*|end)\n?/g, '');
  ok('migrateParts：1字も同じ関数に印を付ける（字下げも残す）', PARTS.data.every((n) => m.includes(`  // part:${n}:begin`) && m.includes(`  // part:${n}:end`)));
  ok('migrateParts：印を外すと元どおり（中身は変えない）', strip(m) === data);
  ok('migrateParts：何度かけても同じ', migrateParts(m, 'data') === m);
  const changed = m.replace(/(\/\/ part:ri:begin[^\n]*\n)[^\n]*\n/, '$1  const ri = (R, a, b) => a;\n');
  ok('migrateParts：印のあいだはひな形に戻す', migrateParts(changed, 'data') === m);
  const mine = m.replace(/(\/\/ part:pickN:begin[^\n]*\n[^\n]*\n)/, '$1  const rankOn = true;\n') + '  const use = rankOn;\n';
  ok('migrateParts：印のあいだの自前の宣言が外から使われていれば、替えない（消えて is not defined になる。machi-enshou）', migrateParts(mine, 'data') === mine);
  const unused = m.replace(/(\/\/ part:pickN:begin[^\n]*\n[^\n]*\n)/, '$1  const spare = 1;\n');
  ok('migrateParts：自前の宣言がどこからも使われていなければ、印のあいだはひな形に戻す', migrateParts(unused, 'data') === m);
  const odd = 'function rng(seed) { return () => 0.5; }\n';
  ok('migrateParts：形のちがう関数は触らない', migrateParts(odd, 'data') === odd);
  const inline = `const x = 1; ${partBody('data', 'ri')}\n`;
  ok('migrateParts：行の途中にあるものは触らない', migrateParts(inline, 'data') === inline);
  const idx = `<script>\n${PARTS.index.map((n) => partBody('index', n)).join('\n')}\n</script>\n`;
  const mi = migrateParts(idx, 'index');
  ok('migrateParts：index の部品（カレンダー・実績）にも印を付け、外すと元どおり', PARTS.index.every((n) => mi.includes(`// part:${n}:begin`)) && strip(mi) === idx && migrateParts(mi, 'index') === mi);
}

// 前の版（template/parts/<種類>/old/）：まだ印の無いゲームの前の版の写しにも印を付け、新しい版に替える（直したら届かなくなるのを防ぐ。2026-11-27 cal の「5問」）
for (const [kind, names] of Object.entries(PARTS)) for (const n of names) for (const old of partOld(kind, n)) {
  ok(`template/parts/${kind}/old/${n}.*.js が今の版とちがう（同じなら置かない）`, old !== partBody(kind, n));
  const t = `<script>\n${old}\n</script>\n`;
  const m = migrateParts(t, kind);
  ok(`migrateParts：${n} の前の版の写しに印を付け、今の版に替える`, m.includes(`// part:${n}:begin`) && m.includes(partBody(kind, n)) && !m.includes(old));
}
ok('カレンダーの案内は問題の数を決めつけない（ゲームごとに出題数がちがう。kawagoe-1day #1 の CodeRabbit）', !/その日の\d+問/.test(partBody('index', 'cal')));

if (errors.length) { for (const e of errors) console.error(`✗ ${e}`); process.exit(1); }
console.log('✓ 部品（template/parts/）');
