/**
 * Screenshots of the newsletter signup box from the built site (no dev server):
 *   tsx tests/signup-shots.ts --out <dir> [--slug 004-taipei-101]
 * Writes home-390.png (phone, scrolled to the signup box), home-1280.png (full page),
 * ep-390.png / ep-1280.png for the lesson (named ep4-* for 004-taipei-101), and
 * sim-390.png (phone, 2 s after Start: the trace and its label). Closes everything it opens.
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { serve } from "./serve";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const outArg = arg("--out");
if (!outArg) throw new Error("usage: tsx tests/signup-shots.ts --out <dir> [--slug <slug>]");
const out = resolve(process.cwd(), outArg);
const slug = arg("--slug") ?? "004-taipei-101";
const ep = slug.startsWith("004") ? "ep4" : `ep-${slug}`;
mkdirSync(out, { recursive: true });

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };

/** Scroll the signup box into the middle of the screen and wait for fonts. */
const toSignup = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.locator("[data-signup-box]").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
};

/** Load lazy images, then back to the top for a full-page shot. */
const fullPage = async (page: Page, path: string) => {
  for (const img of await page.locator("img").all()) await img.scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
  // Grow the viewport to the page first: a full-page capture resizes it, which restarts the cover reveal.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: page.viewportSize()!.width, height });
  await page.waitForTimeout(1500);
  await page.screenshot({ path, fullPage: true });
};

const main = async () => {
  const { url, close } = await serve();
  const browser = await chromium.launch();
  const errors: string[] = [];
  try {
    const shoot = async (opts: object, path: string, act: (page: Page) => Promise<void>) => {
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
      await act(page);
      await ctx.close();
    };
    await shoot(PHONE, "home-390", async (p) => {
      await p.goto(`${url}/`);
      await toSignup(p);
      await p.screenshot({ path: join(out, "home-390.png") });
    });
    await shoot(DESKTOP, "home-1280", async (p) => {
      await p.goto(`${url}/`);
      await fullPage(p, join(out, "home-1280.png"));
    });
    await shoot(PHONE, `${ep}-390`, async (p) => {
      await p.goto(`${url}/lab/${slug}/`);
      await toSignup(p);
      await p.screenshot({ path: join(out, `${ep}-390.png`) });
    });
    await shoot(DESKTOP, `${ep}-1280`, async (p) => {
      await p.goto(`${url}/lab/${slug}/`);
      await fullPage(p, join(out, `${ep}-1280.png`));
    });
    await shoot(PHONE, "sim-390", async (p) => {
      await p.goto(`${url}/lab/${slug}/`);
      await p.getByRole("button", { name: /start/i }).first().click();
      await p.waitForTimeout(2000);
      await p.screenshot({ path: join(out, "sim-390.png") });
    });
  } finally {
    await browser.close();
    await close();
  }
  if (errors.length) throw new Error(`page errors: ${errors.join("; ")}`);
  console.log(`✓ screenshots in ${out}`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
