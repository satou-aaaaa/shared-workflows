// 画面の写真（PNG）を、ブラウザの canvas で読んで画素ごとに比べる（外の部品を入れない。ui-check.mjs の --shots-compare から呼ぶ）。
// 色の差が 24/255 以内（文字の縁の描き方の揺れ）は同じとみなし、違う点の割合を返す。
export async function compareShot(browser, pngA, pngB) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(async ([a, b]) => {
      const load = async (u) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${u}`)).blob()); const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext('2d'); x.drawImage(bm, 0, 0); return { w: bm.width, h: bm.height, d: x.getImageData(0, 0, bm.width, bm.height).data }; };
      const A = await load(a), B = await load(b);
      if (A.w !== B.w || A.h !== B.h) return { sizeChanged: true, ratio: 1, a: `${A.w}x${A.h}`, b: `${B.w}x${B.h}` };
      let diff = 0;
      for (let i = 0; i < A.d.length; i += 4) if (Math.abs(A.d[i] - B.d[i]) > 24 || Math.abs(A.d[i + 1] - B.d[i + 1]) > 24 || Math.abs(A.d[i + 2] - B.d[i + 2]) > 24) diff++;
      return { sizeChanged: false, ratio: diff / (A.w * A.h) };
    }, [pngA.toString('base64'), pngB.toString('base64')]);
  } finally { await page.close(); }
}
