/**
 * Post-build audit, run against dist/ in a real browser (Playwright/Chromium):
 *
 *  1. Fact audit — plays every lesson end to end and, at each stage, fails if any
 *     visible digit is not inside [data-fact] (verified fact), [data-measured]
 *     (the player's own result), [data-meta] (episode number/date) or
 *     [data-source] (citation titles). Backs up the static `bb lint --lab`.
 *  2. Phone + desktop — 390×844 touch and 1280×800, no horizontal scroll.
 *  3. Budget — JS shipped to a lesson page stays under 200 KB.
 *  4. Progress — completing a lesson shows the checkmark + streak on the hub.
 *
 * Usage: tsx tests/audit.ts [--shots <dir>] [--url https://backtestbureau.github.io]  (default: serve dist/)
 */
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type BrowserContextOptions, type Page } from "playwright";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const shotsArg = process.argv.indexOf("--shots");
const shots = shotsArg > 0 ? process.argv[shotsArg + 1] : undefined;
if (shots) mkdirSync(shots, { recursive: true });
const JS_BUDGET = 200 * 1024;

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };

const serve = () =>
  new Promise<{ url: string; close: () => void }>((resolve) => {
    const server = createServer((req, res) => {
      let p = join(dist, decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
      if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
      if (!existsSync(p)) {
        res.writeHead(404, { "content-type": "text/html" });
        return createReadStream(join(dist, "404.html")).pipe(res);
      }
      res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
      createReadStream(p).pipe(res);
    }).listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ url: `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`, close: () => server.close() });
    });
  });

const failures: string[] = [];
const fail = (msg: string) => {
  failures.push(msg);
  console.log(`  ✗ ${msg}`);
};
const ok = (msg: string) => console.log(`  ✓ ${msg}`);

/** Every visible digit must be accounted for. Model designations (X-29) are names. */
const auditDigits = async (page: Page, where: string) => {
  // Plain JS in a string: tsx's keepNames helpers (__name) don't exist inside the page.
  const bad = await page.evaluate<string[]>(String.raw`(() => {
    const ALLOWED = "[data-fact],[data-measured],[data-meta],[data-source]";
    const strip = (s) => s.replace(/\b[A-Z]{1,3}-\d+[A-Z]?\b/g, "");
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script,style,template,[hidden]") || !/\d/.test(strip(n.textContent || ""))) continue;
      if (el.closest(ALLOWED)) continue;
      out.push(JSON.stringify((n.textContent || "").trim().slice(0, 80)) + " in <" + el.tagName.toLowerCase() + " class='" + el.className + "'>");
    }
    for (const el of document.querySelectorAll("[aria-label],[alt]")) {
      for (const a of ["aria-label", "alt"]) {
        const v = el.getAttribute(a);
        if (v && /\d/.test(strip(v)) && !el.closest(ALLOWED)) out.push(a + "=" + JSON.stringify(v));
      }
    }
    return out;
  })()`);
  if (bad.length) bad.forEach((b) => fail(`${where}: unbacked number ${b}`));
  else ok(`${where}: every visible number is a verified fact or a measured result`);
};

const noHorizontalScroll = async (page: Page, where: string) => {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  if (sw > cw) fail(`${where}: horizontal scroll (${sw} > ${cw})`);
};

const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: false });
};

const lessonSlugs = () => readdirSync(join(dist, "lab")).filter((d) => existsSync(join(dist, "lab", d, "index.html")));

const run = async (label: string, ctxOpts: BrowserContextOptions, base: string) => {
  console.log(`\n${label}`);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...ctxOpts, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // Hub.
  await page.goto(base + "/");
  await noHorizontalScroll(page, "hub");
  await auditDigits(page, "hub");
  const cards = await page.locator("[data-slug]").count();
  cards > 0 ? ok(`hub lists ${cards} episodes`) : fail("hub has no episode cards");
  await shot(page, `${label}-hub`);
  const premature = await page.locator("[data-done]:visible").count();
  premature ? fail(`hub shows ${premature} checkmark(s) before any lesson was completed`) : ok("hub starts with no checkmarks");

  for (const slug of lessonSlugs()) {
    let jsBytes = 0;
    const onResp = async (r: import("playwright").Response) => {
      if (r.url().endsWith(".js")) jsBytes += (await r.body().catch(() => Buffer.alloc(0))).length;
    };
    page.on("response", onResp);
    await page.goto(`${base}/lab/${slug}/`);
    await page.getByRole("button", { name: /start, computer off/i }).waitFor();
    page.off("response", onResp);
    jsBytes < JS_BUDGET ? ok(`${slug}: ${(jsBytes / 1024).toFixed(1)} KB of JS (budget ${JS_BUDGET / 1024} KB)`) : fail(`${slug}: ${jsBytes} B of JS exceeds budget`);
    await noHorizontalScroll(page, `${slug} intro`);
    await auditDigits(page, `${slug} intro`);
    await shot(page, `${label}-1-intro`);

    // Round one: computer off. Let the gust hit, then fight it a little (drag on touch, keys on desktop).
    await page.getByRole("button", { name: /start, computer off/i }).click();
    await page.waitForTimeout(1900);
    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();
    if (ctxOpts.hasTouch && box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 30, { steps: 4 });
      await shot(page, `${label}-2-flying`);
      await page.mouse.up();
    } else {
      await page.keyboard.down("ArrowUp");
      await shot(page, `${label}-2-flying`);
      await page.waitForTimeout(150);
      await page.keyboard.up("ArrowUp");
    }
    await auditDigits(page, `${slug} flying (computer off)`);
    await page.getByText(/you lasted|you held it/i).waitFor({ timeout: 15000 });
    await auditDigits(page, `${slug} round-one result`);
    await noHorizontalScroll(page, `${slug} result`);
    await shot(page, `${label}-3-result`);

    // Round two: computer on, shake the stick, it must not crash.
    await page.getByRole("button", { name: /computer on/i }).click();
    await page.getByRole("button", { name: /start, computer on/i }).click();
    for (let i = 0; i < 18; i++) {
      const key = i % 2 ? "ArrowUp" : "ArrowDown";
      await page.keyboard.down(key);
      await page.waitForTimeout(120);
      await page.keyboard.up(key);
      if (i === 12) await shot(page, `${label}-4-fbw`);
    }
    await auditDigits(page, `${slug} flying (computer on)`);
    if (await page.getByText("Lost it.").count()) fail(`${slug}: jet crashed with the computer on`);
    else ok(`${slug}: computer held the jet while the stick was shaken`);
    const cont = page.getByRole("button", { name: /continue to the quiz/i });
    await cont.waitFor({ timeout: 8000 });
    await cont.click();

    // Quiz: answer each question, auditing the explanation text too.
    for (let q = 0; ; q++) {
      await page.locator(".choice").first().waitFor();
      await auditDigits(page, `${slug} quiz q${q + 1}`);
      await page.locator(".choice").nth(q % 2).click();
      await auditDigits(page, `${slug} quiz q${q + 1} answered`);
      if (q === 0) await shot(page, `${label}-5-quiz`);
      const next = page.getByRole("button", { name: /next question|see your result/i });
      const isLast = /see your result/i.test((await next.textContent()) ?? "");
      await next.click();
      if (isLast) break;
    }

    // End screen + share.
    await page.getByText("Lesson complete").waitFor();
    await auditDigits(page, `${slug} end screen`);
    await noHorizontalScroll(page, `${slug} end`);
    await page.evaluate(() => {
      // Force the clipboard fallback so the copied text can be inspected.
      (navigator as { share?: unknown }).share = undefined;
    });
    await page.getByRole("button", { name: /share your result/i }).click();
    await page.getByText(/link copied/i).waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    /I survived \d+\.\d s flying the X-29 without a computer\. Quiz: \d\/\d\./.test(copied) ? ok(`share text: "${copied}"`) : fail(`unexpected share text: ${copied}`);
    await shot(page, `${label}-6-end`);

    // Back on the hub: checkmark + streak.
    await page.goto(base + "/");
    const done = await page.locator(`[data-slug="${slug}"] [data-done]`).isVisible();
    const others = await page.locator(`[data-slug]:not([data-slug="${slug}"]) [data-done]:visible`).count();
    if (others) fail(`hub marks ${others} other episode(s) as completed`);
    const streak = await page.locator("[data-streak]").isVisible();
    done && streak ? ok("hub shows the completed checkmark and a streak") : fail(`hub progress not shown (done=${done}, streak=${streak})`);
    await auditDigits(page, "hub after completion");
    await shot(page, `${label}-7-hub-done`);
  }

  errors.length ? errors.forEach((e) => fail(`browser error: ${e}`)) : ok("no console errors");
  await browser.close();
};

const main = async () => {
  if (!existsSync(join(dist, "index.html"))) throw new Error("dist/ is missing — run `pnpm --filter @blackbox/lab build` first");
  const urlArg = process.argv.indexOf("--url");
  const { url, close } = urlArg > 0 ? { url: (process.argv[urlArg + 1] ?? "").replace(/\/$/, ""), close: () => undefined } : await serve();
  try {
    await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, url);
    await run("desktop", { viewport: { width: 1280, height: 800 } }, url);
    await run("reduced-motion", { viewport: { width: 390, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true }, url);
  } finally {
    close();
  }
  if (failures.length) {
    console.log(`\n✗ ${failures.length} audit failure(s)`);
    process.exit(1);
  }
  console.log("\n✓ Lab audit passed");
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
