// 文字のずれ・重なり・はみ出しを機械で見つける（ui-check.mjs の "layout": true から呼ぶ。ブラウザの中で動く 1 つの関数）。
// 2026-12-15 satou さん「デザイン周りや文字のずれが見受けられる」。見た目の崩れを人の目だけに頼らない。
// 見ること（routines/ui-rules.md U26〜U29）:
//   vcenter … ボタン・欄・見出しの帯の中で、字が上か下に寄っている（字の上の余白と下の余白の差が VCENTER_TOL px より大きい）
//   clip    … 字が入れ物からはみ出して切れている（overflow が hidden・clip で、中の字が入りきらない）
//   overlap … 字を持つ別々の部品どうしが重なっている（入れ子・絶対配置の意図した重ねは見ない）
//   rowalign… 同じ行に並んだ同じ大きさの字の部品どうしで、字の上端が揃っていない（ROW_TOL px より大きい）
//   wrap    … ボタン・ラベル・見出しの字が 1〜2 字だけ次の行へ落ちている
export function layoutProbe({ scopeSel, vcenterTol, rowTol }) {
  const scope = scopeSel ? document.querySelector(scopeSel) : document.body;
  const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('dialog:not([open])') && !(e.closest('details:not([open])') && !e.closest('summary')) && !e.closest('[hidden]');
  const label = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : ''}「${(e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 10)}」`;
  // 字の範囲（その部品の直接の字だけ。入れ子の部品の字は含めない）
  const textRect = (e) => {
    const rects = [];
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim()) continue;
      const p = n.parentElement;
      if (p !== e && p.closest('button,a,input,select,textarea,summary,label') !== e.closest('button,a,input,select,textarea,summary,label')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
    }
    if (!rects.length) return null;
    return { top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)), left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)), lines: new Set(rects.map((r) => Math.round(r.top / 4))).size };
  };
  const out = { vcenter: [], clip: [], overlap: [], rowalign: [], wrap: [] };
  // 1) vcenter：字だけが入ったボタン・欄・帯（高さのある入れ物）。字の上下の余白の差を見る
  const boxes = [...scope.querySelectorAll('button,a.btn,a[class*=btn],a[class*=button],summary,[role=button],select,input[type=button],input[type=submit],.chip,.badge,.pill,.tag,th')].filter(vis);
  for (const e of boxes) {
    if (e.matches('select,input')) continue; // 欄の中の字はブラウザが真ん中に置く（範囲が取れない）
    const t = textRect(e);
    if (!t || t.lines > 1) continue;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.height < 20) continue;
    // 字の箱は line-height ぶんあるので、字のグリフの上下ではなく行の箱で見る（フォントの上下の余白は同じ）
    const above = t.top - r.top - parseFloat(cs.borderTopWidth), below = r.bottom - t.bottom - parseFloat(cs.borderBottomWidth);
    if (Math.abs(above - below) > vcenterTol && cs.display !== 'table-cell' && cs.verticalAlign !== 'top') out.vcenter.push(`${label(e)}（上${above.toFixed(1)}・下${below.toFixed(1)}）`);
  }
  // 2) clip：切れた字
  for (const e of scope.querySelectorAll('button,a,label,p,li,h1,h2,h3,h4,span,div,td,th,summary')) {
    if (!vis(e) || !(e.textContent || '').trim()) continue;
    const cs = getComputedStyle(e);
    const hidden = (v) => v === 'hidden' || v === 'clip';
    if (!(hidden(cs.overflowX) || hidden(cs.overflowY))) continue;
    if (cs.textOverflow === 'ellipsis') continue; // 「…」で省くと決めてある
    if ((hidden(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) || (hidden(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && !cs.webkitLineClamp)) out.clip.push(`${label(e)}（${e.scrollWidth}x${e.scrollHeight} が ${e.clientWidth}x${e.clientHeight} に入らない）`);
  }
  // 3) overlap：字を持つ部品どうしの重なり
  const leaves = [...scope.querySelectorAll('button,a,label,p,li,h1,h2,h3,h4,h5,span,td,th,summary,input:not([type=hidden]),select,textarea,legend,small,strong,em')]
    .filter((e) => vis(e) && ((e.textContent || '').trim() || e.matches('input,select,textarea')))
    .filter((e) => !e.querySelector('button,a,label,p,li,h1,h2,h3,h4,h5,td,th,summary,input,select,textarea,legend') || e.matches('label,a,button,summary'))
    .filter((e) => { const p = getComputedStyle(e).position; return p !== 'absolute' && p !== 'fixed'; });
  // 行をまたぐ文の中のリンク・強調は、行ごとの箱（getClientRects）で見る（外接の箱で見ると別の行と重なって見える）
  const frags = (e) => [...e.getClientRects()].filter((r) => r.width >= 2 && r.height >= 2);
  const seenPair = new Set();
  for (let i = 0; i < leaves.length; i++) {
    const A = frags(leaves[i]);
    if (!A.length) continue;
    for (let j = i + 1; j < leaves.length; j++) {
      const a = leaves[i], b = leaves[j];
      if (a.contains(b) || b.contains(a) || (a.closest('label') && a.closest('label') === b.closest('label'))) continue;
      let hit = null;
      for (const ra of A) for (const rb of frags(b)) {
        const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (w > 3 && h > 3) hit = [w, h];
      }
      if (!hit) continue;
      const k = label(a) + '×' + label(b);
      if (!seenPair.has(k)) { seenPair.add(k); out.overlap.push(`${label(a)}と${label(b)}（${Math.round(hit[0])}x${Math.round(hit[1])}）`); }
    }
  }
  // 4) rowalign：同じ親の中で同じ行に並んだ、同じ大きさの字の子どうし（字の上端がそろわない）
  const parents = new Set();
  for (const e of scope.querySelectorAll('button,a,label,span,strong,small,input,select')) if (vis(e) && e.parentElement) parents.add(e.parentElement);
  for (const p of parents) {
    const ps = getComputedStyle(p);
    if (!/flex|grid/.test(ps.display) || ps.alignItems.includes('baseline') === false && ps.alignItems !== 'center' && ps.alignItems !== 'normal' && ps.alignItems !== 'stretch') continue;
    if (ps.flexDirection.startsWith('column')) continue;
    const kids = [...p.children].filter((c) => vis(c) && (c.textContent || '').trim() && !c.matches('input,select,textarea') && !/^(absolute|fixed)$/.test(getComputedStyle(c).position));
    if (kids.length < 2) continue;
    const info = kids.map((c) => ({ c, t: textRect(c), fs: getComputedStyle(c).fontSize, r: c.getBoundingClientRect() })).filter((x) => x.t && x.t.lines === 1);
    for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) {
      const a = info[i], b = info[j];
      if (a.fs !== b.fs) continue;
      const sameRow = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > Math.min(a.r.height, b.r.height) * 0.5;
      if (!sameRow) continue;
      // 箱の大きさが同じ（ボタンどうしなど）なのに字の位置が違うものだけ
      if (Math.abs(a.r.height - b.r.height) > 1) continue;
      const dt = Math.abs((a.t.top - a.r.top) - (b.t.top - b.r.top));
      if (dt > rowTol) out.rowalign.push(`${label(a.c)}と${label(b.c)}（字の位置が${dt.toFixed(1)}px違う）`);
    }
  }
  // 5) wrap：ボタン・ラベル・見出しの 1〜2 字落ち
  for (const e of scope.querySelectorAll('button,a.btn,summary,label,h1,h2,h3,h4,legend,th')) {
    if (!vis(e) || e.querySelector('button,input,select,textarea,p,ul,ol,table,div')) continue;
    const t = (e.textContent || '').replace(/\s+/g, ' ').trim();
    if (t.length < 4 || t.length > 120) continue;
    const lines = [];
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const str = n.textContent;
      for (let i = 0; i < str.length; i++) {
        if (/\s/.test(str[i])) continue;
        const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
        const rc = rg.getClientRects()[0];
        if (!rc || !rc.width) continue;
        const top = Math.round(rc.top / 4), last = lines[lines.length - 1];
        if (last && Math.abs(last.top - top) <= 1) last.n++; else lines.push({ top, n: 1 });
      }
    }
    if (lines.length >= 2 && lines[lines.length - 1].n <= 2) out.wrap.push(`${label(e)}（${lines[lines.length - 1].n}字）`);
  }
  return out;
}
