// スマホ幅（390px）で、有料サービスの画面を本物のブラウザで開いて測る（押す所の大きさ・横にはみ出す物・小さすぎる字・JS のエラー）。写しは /tmp/mobile-shots に残す。
//   node scripts/mobile-audit.mjs <サービスのフォルダ> [画面名の一部]
// 画面は、そのサービスの test/ux.config.mjs の crawl と、test/mobile.screens.mjs（足した画面。{name, path, as, setup, ready, act}。path は文字列か (setup の返り値)=>文字列）。
// 手元：NODE_PATH=/opt/node-tools/node_modules CHROMIUM_PATH=<chrome> node scripts/mobile-audit.mjs ../roumu-gimu-pack
// 作られた理由：2026-12-22 スマホ幅で実際に押して回ると、押しても何も起きないように見える・押す所が小さい・▶が字に重なる、が出た（incidents/2026-12-23-mobile-never-operated.md）。
// 目で見る写しの採点（長さ・見出しの位置・空白）は人か AI が、/tmp/mobile-shots の写しを見て行う。ここは数えられる物だけ。
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
mkdirSync("/tmp/mobile-shots", { recursive: true });
const dir = process.argv[2], filter = process.argv[3];
const cfg = (await import(pathToFileURL(join(dir, "test/ux.config.mjs")))).default;
const extra = (await import(pathToFileURL(join(dir, "test/mobile.screens.mjs"))).catch(() => ({ default: [] }))).default;
const ux = await import(pathToFileURL(join(dir, "test/kit/ux.mjs")));
const pw = ux.playwrightOrNull();
const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const screens = [...(cfg.crawl ?? []), ...extra].filter((s) => !filter || s.name.includes(filter));
const name = (await import("node:path")).resolve(dir).split("/").pop();
for (const s of screens) {
  const app = await ux.startApp({ worker: cfg.worker, db: cfg.fakeD1(), publicDir: cfg.publicDir, env: cfg.env });
  try {
    let sess = {};
    if (s.as) { const a = await app.login(s.as); sess = { cookie: a.cookie }; }
    let ctx = {};
    if (s.setup) ctx = (await s.setup({ call: app.call, cookie: sess.cookie, app })) ?? {};
    const page = await ux.newPage(browser, app, { as: s.as, viewport: { width: 390, height: 844 } });
    const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
    await page.goto(app.base + (typeof s.path === "function" ? s.path(ctx) : s.path));
    if (s.ready) await page.waitForSelector(s.ready, { timeout: 5000 }).catch(() => errs.push("ready not found " + s.ready));
    if (s.act) await s.act(page, ctx);
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
      const desc = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + " «" + (e.innerText || e.value || e.getAttribute("aria-label") || "").trim().slice(0, 20).replace(/\n/g, " ") + "»";
      const over = [...document.querySelectorAll("body *")].filter((e) => vis(e) && e.getBoundingClientRect().right > W + 1 && !e.closest(".scroll,[style*='overflow']")).slice(0, 6).map(desc);
      const small = [...document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]")].filter((e) => { if (!vis(e) || e.closest("footer,.site-footer") || (e.tagName==="INPUT" && e.closest("label"))) return false; const b = e.getBoundingClientRect(); return (b.height < 40 || (b.width < 40 && e.tagName !== "INPUT")) && !(e.tagName === "A" && getComputedStyle(e).display === "inline" && e.closest("p,li,td")); }).slice(0, 8).map((e) => { const b = e.getBoundingClientRect(); return desc(e) + ` ${Math.round(b.width)}x${Math.round(b.height)}`; });
      const tiny = [...document.querySelectorAll("body *")].filter((e) => vis(e) && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).slice(0, 4).map(desc);
      return { W, sw: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, over, small, tiny };
    });
    const file = `/tmp/mobile-shots/${name}-${s.name.replace(/[^\w぀-ヿ一-鿿]/g, "_")}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const bad = r.sw > r.W || r.over.length || r.small.length || r.tiny.length || errs.length;
    console.log(`${bad ? "✗" : "✓"} ${name} | ${s.name} | h=${r.h} sw=${r.sw}/${r.W}`);
    if (r.sw > r.W) console.log("   横にはみ出し");
    for (const k of ["over", "small", "tiny"]) for (const x of r[k]) console.log(`   ${k}: ${x}`);
    for (const e of errs) console.log("   err:", e);
    await page.close();
  } catch (e) { console.log(`! ${name} | ${s.name} | ${e.message.split("\n")[0]}`); }
  finally { await app.close?.(); }
}
await browser.close(); process.exit(0);
