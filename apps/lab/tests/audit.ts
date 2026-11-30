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
 *  5. Newsletter — the hub and every lesson page carry exactly one signup form: a labelled
 *     type=email input posting to Buttondown, or a disabled button while no username is set.
 *
 * Usage: tsx tests/audit.ts [--shots <dir>] [--url https://backtestbureau.github.io]  (default: serve dist/)
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type BrowserContextOptions, type Page } from "playwright";
import { NAMED_NUMBERS_SOURCE } from "@blackbox/schema";
import channelJson from "../content/channel.json";
import { PLAYBOOKS } from "./playbooks/index";
import { dist, serve } from "./serve";
const shotsArg = process.argv.indexOf("--shots");
const shots = shotsArg > 0 ? process.argv[shotsArg + 1] : undefined;
if (shots) mkdirSync(shots, { recursive: true });
const JS_BUDGET = 200 * 1024;

const failures: string[] = [];
const fail = (msg: string) => {
  failures.push(msg);
  console.log(`  ✗ ${msg}`);
};
const ok = (msg: string) => console.log(`  ✓ ${msg}`);

/** Every visible digit must be accounted for. Names with digits (X-29, Taipei 101) are names. */
const auditDigits = async (page: Page, where: string) => {
  // Plain JS in a string: tsx's keepNames helpers (__name) don't exist inside the page.
  const bad = await page.evaluate<string[]>(String.raw`(() => {
    const ALLOWED = "[data-fact],[data-measured],[data-meta],[data-source]";
    const NAMES = new RegExp(${JSON.stringify(NAMED_NUMBERS_SOURCE)}, "g");
    const strip = (s) => s.replace(NAMES, " ");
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

const BUTTONDOWN = /^https:\/\/buttondown\.com\/api\/emails\/embed-subscribe\/[A-Za-z0-9_-]+$/;
const newsletterUser = channelJson.newsletter.buttondownUsername.trim();

/** One signup form per page; a labelled email field; Buttondown action when configured, a disabled button when not. */
const auditSignup = async (page: Page, where: string) => {
  const forms = await page.locator("form[data-signup]").evaluateAll((els) =>
    els.map((el) => {
      const f = el as HTMLFormElement;
      const input = f.querySelector<HTMLInputElement>('input[name="email"]');
      const label = input?.id ? f.querySelector(`label[for="${input.id}"]`)?.textContent?.trim() ?? "" : "";
      const btn = f.querySelector<HTMLButtonElement>('button[type="submit"]');
      const embed = f.querySelector<HTMLInputElement>('input[type="hidden"][name="embed"]')?.value ?? "";
      const r = btn?.getBoundingClientRect();
      const ir = input?.getBoundingClientRect();
      return {
        action: f.getAttribute("action"),
        method: f.method,
        type: input?.type ?? "",
        required: !!input?.required,
        autocomplete: input?.getAttribute("autocomplete") ?? "",
        label,
        embed,
        disabled: !!btn?.disabled,
        ariaDisabled: btn?.getAttribute("aria-disabled") === "true",
        btnText: btn?.textContent?.trim() ?? "",
        tall: !!r && !!ir && r.height >= 44 && ir.height >= 44,
      };
    }),
  );
  const allForms = await page.locator("form").count();
  if (forms.length !== 1 || allForms !== 1) return fail(`${where}: expected exactly one signup form, found ${forms.length} (of ${allForms} forms)`);
  const f = forms[0]!;
  if (f.type !== "email" || !f.required || f.autocomplete !== "email") fail(`${where}: signup input is not a required type=email field with autocomplete=email`);
  if (!f.label) fail(`${where}: signup email input has no label`);
  if (f.embed !== "1") fail(`${where}: signup form is missing the Buttondown embed field`);
  if (!f.tall) fail(`${where}: signup input or button is under 44 px tall`);
  if (newsletterUser) {
    if (f.method !== "post" || !BUTTONDOWN.test(f.action ?? "") || !f.action?.endsWith("/" + newsletterUser)) fail(`${where}: signup form posts to ${f.action ?? "nowhere"}, not Buttondown's embed endpoint for "${newsletterUser}"`);
    else if (f.disabled || f.ariaDisabled) fail(`${where}: signup button is disabled although a username is set`);
    else ok(`${where}: signup form posts to Buttondown ("${f.btnText}")`);
  } else {
    if (f.action !== null) fail(`${where}: signup form has an action (${f.action}) but no username is set`);
    else if (!f.disabled || !f.ariaDisabled) fail(`${where}: signup button is enabled with no Buttondown username set`);
    else ok(`${where}: signup box renders with a disabled "${f.btnText}" (no Buttondown username yet)`);
  }
};

const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: false });
};

/** Article pages: credited, lazy, responsive photos with alt text; captioned, credited drawings; credits and sources present. */
const auditArticle = async (page: Page, slug: string) => {
  const imgs = await page.locator(".story img").evaluateAll((els) =>
    els.map((el) => {
      const i = el as HTMLImageElement;
      const fig = i.closest("figure");
      return {
        src: i.getAttribute("src") ?? "",
        alt: i.getAttribute("alt") ?? "",
        lazy: i.getAttribute("loading") === "lazy",
        sized: !!i.getAttribute("width") && !!i.getAttribute("height"),
        responsive: !!i.getAttribute("srcset") || !!i.closest("picture"),
        credit: !!fig?.querySelector("figcaption[data-source] a[href]"),
        fit: getComputedStyle(i).objectFit,
      };
    }),
  );
  if (!imgs.length) fail(`${slug}: article has no images`);
  for (const im of imgs) {
    const name = im.src.split("/").pop();
    if (!im.alt.trim()) fail(`${slug}: article image ${name} has no alt text`);
    if (!im.lazy) fail(`${slug}: article image ${name} is not lazy-loaded`);
    if (!im.sized) fail(`${slug}: article image ${name} has no width/height`);
    if (!im.responsive) fail(`${slug}: article image ${name} has no srcset`);
    if (!im.credit) fail(`${slug}: article image ${name} has no credit with a link under it`);
    if (im.fit === "cover") fail(`${slug}: article image ${name} is cropped (object-fit: cover)`);
  }
  // Drawings: the lesson's own illustration, inline SVG with an accessible name, a caption, no text inside.
  const drawings = await page.locator(".story__drawing").evaluateAll((els) =>
    els.map((el) => {
      const svg = el.querySelector("svg");
      return { svg: !!svg, label: svg?.getAttribute("aria-label") ?? "", texts: svg?.querySelectorAll("text").length ?? 0, caption: el.querySelector("figcaption")?.textContent?.trim() ?? "" };
    }),
  );
  for (const d of drawings) {
    if (!d.svg || !d.label.trim()) fail(`${slug}: article drawing has no labelled SVG`);
    if (d.texts) fail(`${slug}: article drawing paints text (numbers belong in the DOM)`);
    /^Illustration: BlackBox\b/.test(d.caption) ? ok(`${slug}: drawing captioned "${d.caption}"`) : fail(`${slug}: drawing caption unexpected: "${d.caption}"`);
  }
  const creditItems = await page.locator(".story__credits li").allTextContents();
  const credits = creditItems.length;
  const refs = await page.locator("#sources .refs a[href]").count();
  credits >= imgs.length + drawings.length
    ? ok(`${slug}: article has ${imgs.length} credited photos, ${drawings.length} drawing(s), and a credits block of ${credits}`)
    : fail(`${slug}: credits block lists ${credits} of ${imgs.length + drawings.length} images`);
  if (drawings.length && !creditItems.some((c) => /^Diagram: BlackBox illustration$/.test(c.trim()))) fail(`${slug}: credits block doesn't credit the BlackBox diagram`);
  refs > 0 ? ok(`${slug}: sources list has ${refs} links`) : fail(`${slug}: no linked sources`);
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
  await auditSignup(page, "hub");
  const cards = await page.locator("[data-slug]").count();
  const hubSlugs = await page.locator("[data-slug]").evaluateAll((els) => els.map((e) => e.getAttribute("data-slug") ?? ""));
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
    // Years are never number-formatted: no "2,004" / "1,945" anywhere on the page. Tagged
    // non-year numbers (a verified 2,048 in a halving chain, a measured result) are not years,
    // so they're set aside first; untagged text and year facts are still checked.
    const yearish = (
      await page.evaluate(() => {
        const doc = document.documentElement.cloneNode(true) as HTMLElement;
        doc.querySelectorAll('[data-fact]:not([data-kind="year"]), [data-measured]').forEach((el) => el.remove());
        return doc.outerHTML;
      })
    ).match(/\b(?:1,9|2,0)\d\d\b/g);
    yearish ? fail(`${slug}: year-like number with a thousands separator: ${yearish.join(", ")}`) : ok(`${slug}: no grouped years in the page`);
    await auditSignup(page, slug);
    if (await page.locator(".story").count()) await auditArticle(page, slug);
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
    // A lesson whose episode has no hub card yet (not exported, so not in content/episodes.json)
    // can't show a checkmark: check its stored completion instead, and say so.
    if (!hubSlugs.includes(slug)) {
      const stored = await page.evaluate((s) => JSON.parse(localStorage.getItem("blackbox-lab:v1") ?? "{}")?.completed?.[s] ?? null, slug);
      stored ? ok(`${slug}: completion stored; hub checkmark check skipped (no hub card until bb export)`) : fail(`${slug}: completion was not stored`);
      await page.goto(base + "/");
      if (await page.locator(`[data-slug="${slug}"]`).count()) fail(`hub unexpectedly lists ${slug}`);
      await auditDigits(page, "hub after completion");
      continue;
    }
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
  const { url, close } = urlArg > 0 ? { url: (process.argv[urlArg + 1] ?? "").replace(/\/$/, ""), close: async () => undefined } : await serve();
  try {
    await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, url);
    await run("desktop", { viewport: { width: 1280, height: 800 } }, url);
    await run("reduced-motion", { viewport: { width: 390, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true }, url);
  } finally {
    await close();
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
