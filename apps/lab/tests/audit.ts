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
import { PLAYBOOKS } from "./playbooks/index";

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

  const completed: string[] = [];
  for (const slug of lessonSlugs()) {
    const book = PLAYBOOKS[slug];
    if (!book) {
      fail(`no audit playbook for ${slug} (add one in tests/playbooks/)`);
      continue;
    }
    let jsBytes = 0;
    const onResp = async (r: import("playwright").Response) => {
      if (r.url().endsWith(".js")) jsBytes += (await r.body().catch(() => Buffer.alloc(0))).length;
    };
    page.on("response", onResp);
    await page.goto(`${base}/lab/${slug}/`);
    const start = page.getByRole("button", { name: book.start });
    await start.waitFor();
    page.off("response", onResp);
    jsBytes < JS_BUDGET ? ok(`${slug}: ${(jsBytes / 1024).toFixed(1)} KB of JS (budget ${JS_BUDGET / 1024} KB)`) : fail(`${slug}: ${jsBytes} B of JS exceeds budget`);
    await noHorizontalScroll(page, `${slug} intro`);
    await auditDigits(page, `${slug} intro`);
    // Phones: the instrument and the first Start button are on the first screen, no scrolling.
    if (ctxOpts.hasTouch) {
      const vh = page.viewportSize()?.height ?? 0;
      const [b, c] = [await start.boundingBox(), await page.locator("canvas").first().boundingBox()];
      b && c && b.y + b.height <= vh && c.y < vh ? ok(`${slug}: instrument and Start are on the first screen`) : fail(`${slug}: Start is below the first screen (${b ? Math.round(b.y + b.height) : "?"} > ${vh})`);
    }
    await shot(page, `${label}-${slug}-1-intro`);

    await book.play({
      page,
      slug,
      label: `${label}-${slug}`,
      touch: !!ctxOpts.hasTouch,
      reducedMotion: ctxOpts.reducedMotion === "reduce",
      audit: (where) => auditDigits(page, where),
      noScroll: (where) => noHorizontalScroll(page, where),
      shot: (name) => shot(page, name),
      ok,
      fail,
    });

    // Quiz: answer each question, auditing the explanation text too.
    for (let q = 0; ; q++) {
      await page.locator(".choice").first().waitFor();
      await auditDigits(page, `${slug} quiz q${q + 1}`);
      await page.locator(".choice").nth(q % 2).click();
      await auditDigits(page, `${slug} quiz q${q + 1} answered`);
      if (q === 0) await shot(page, `${label}-${slug}-6-quiz`);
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
    book.share.test(copied) ? ok(`share text: "${copied}"`) : fail(`unexpected share text: ${copied}`);
    await shot(page, `${label}-${slug}-7-end`);

    // Back on the hub: every lesson finished so far is checked, nothing else is; streak shows.
    completed.push(slug);
    await page.goto(base + "/");
    for (const s of completed) if (!(await page.locator(`[data-slug="${s}"] [data-done]`).isVisible())) fail(`hub does not show ${s} as completed`);
    const others = await page.locator(completed.map((s) => `[data-slug]:not([data-slug="${s}"])`).join("") + " [data-done]:visible").count();
    if (others) fail(`hub marks ${others} unfinished episode(s) as completed`);
    const streak = await page.locator("[data-streak]").isVisible();
    streak ? ok(`hub shows ${completed.length} completed checkmark(s) and a streak`) : fail("hub streak not shown");
    await auditDigits(page, "hub after completion");
    await shot(page, `${label}-${slug}-8-hub-done`);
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
