/**
 * Screenshots of one lesson page from the built site (no dev server):
 *   tsx tests/shots.ts <slug> --out <dir>
 * Writes post-390.png (the story, phone), post-1280.png (full page, desktop),
 * sim-390.png and sim-1280.png (the instrument, 2 s after Start, using the lesson playbook's Start
 * button; with an optional `setup` the sim is put in a telling state first). Closes everything it opens.
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Browser } from "playwright";
import { PLAYBOOKS } from "./playbooks";
import { serve } from "./serve";

const slug = process.argv[2];
const outArg = process.argv.indexOf("--out");
if (!slug || outArg < 0) throw new Error("usage: tsx tests/shots.ts <slug> --out <dir>");
const book = PLAYBOOKS[slug];
if (!book) throw new Error(`no playbook for ${slug} (tests/playbooks)`);
const out = resolve(process.cwd(), process.argv[outArg + 1] ?? "");
mkdirSync(out, { recursive: true });

const run = async (browser: Browser, base: string, size: "390" | "1280") => {
  const phone = size === "390";
  const ctx = await browser.newContext(
    phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } },
  );
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/lab/${slug}/`);
  await page.getByRole("button", { name: book.start }).waitFor();

  // Post: phone = the top of the story; desktop = the whole page.
  if (phone) {
    await page.locator("#story").scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById("story")?.scrollIntoView({ block: "start" }));
    await page.locator("#story img").first().evaluate((i: HTMLImageElement) => (i.complete ? null : new Promise((r) => (i.onload = r))));
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, "post-390.png") });
  } else {
    for (const img of await page.locator("#story img").all()) await img.scrollIntoViewIfNeeded();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(out, "post-1280.png"), fullPage: true });
  }

  // Sim: from the top of the page, press Start (and the lesson's shot setup), then let it run.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: book.start }).click();
  await book.shotSetup?.(page);
  await page.waitForTimeout(2000);
  if (!phone) await page.locator("#play-top").scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, `sim-${size}.png`) });
  await ctx.close();
  if (errors.length) throw new Error(`page errors at ${size}: ${errors.join("; ")}`);
};

const main = async () => {
  const { url, close } = await serve();
  const browser = await chromium.launch();
  try {
    await run(browser, url, "390");
    await run(browser, url, "1280");
  } finally {
    await browser.close();
    await close();
  }
  console.log(`✓ screenshots in ${out}`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
