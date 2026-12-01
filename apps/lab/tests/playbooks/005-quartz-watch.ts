import type { Page } from "playwright";
import type { Playbook } from "./types";

const setRange = async (page: Page, sel: string, v: string) => {
  await page.locator(sel).fill(v);
  await page.locator(sel).dispatchEvent("input");
};

/** "Can you count a crystal down to one second?": start, add stages, try the presets, mistune. */
export const quartzWatch: Playbook = {
  start: /start the crystal/i,
  /** Screenshots: the full modern chain, fifteen stages, ticking once a second. */
  shotSetup: async (page) => {
    await setRange(page, "#hm-stages", "15");
    // Filling the slider scrolls it into view; bring the instrument back to the top for the shot.
    await page.evaluate(() => document.getElementById("play-top")?.scrollIntoView({ block: "start" }));
  },
  share: /^I halved a quartz crystal's beat \d+ times to get one tick a second\. Quiz: \d\/\d\./,
  play: async ({ page, slug, label, audit, noScroll, shot, ok, fail }) => {
    await page.getByRole("button", { name: /start the crystal/i }).click();
    await page.locator("#hm-stages").waitFor();
    const heading = async () => ((await page.locator("#play-heading").textContent()) ?? "").trim();

    // The fork is labelled illustrative.
    /illustrative/i.test((await page.locator(".hm__illustrative").textContent()) ?? "") ? ok(`${slug}: fork labelled illustrative`) : fail(`${slug}: fork not labelled illustrative`);

    // Modern watch: fifteen boxes; fourteen stages is not one a second, fifteen is.
    const boxes = await page.locator(".hm__box").count();
    boxes === 15 ? ok(`${slug}: modern watch shows 15 divider boxes`) : fail(`${slug}: expected 15 divider boxes, found ${boxes}`);
    await setRange(page, "#hm-stages", "14");
    /one tick a second/i.test(await heading()) ? fail(`${slug}: 14 stages claims one tick a second`) : ok(`${slug}: 14 stages is not one tick a second ("${await heading()}")`);
    await setRange(page, "#hm-stages", "15");
    await page.getByRole("heading", { name: /one tick a second/i }).waitFor();
    ok(`${slug}: 15 stages give one tick a second`);
    /too fast to show \(illustrative\)/i.test((await page.locator(".hm__chain").textContent()) ?? "") ? ok(`${slug}: fast LEDs labelled illustrative`) : fail(`${slug}: fast-LED note missing`);
    const last = page.locator(".hm__box").nth(14).locator(".fact");
    ((await last.textContent()) ?? "").trim() === "1 Hz" ? ok(`${slug}: last box reads 1 Hz`) : fail(`${slug}: last box reads "${await last.textContent()}"`);
    await page.waitForTimeout(2200);
    /^\d{1,3}(,\d{3})+$/.test(((await page.locator(".hm__count .measured").textContent()) ?? "").trim())
      ? ok(`${slug}: vibration counter has thousands separators`)
      : fail(`${slug}: vibration counter "${await page.locator(".hm__count .measured").textContent()}" not grouped`);
    await audit(`${slug} one a second`);
    await noScroll(`${slug} one a second`);
    await shot(`${label}-2-one-hz`);

    // Seiko Astron: thirteen halvings land on one.
    await page.getByRole("button", { name: /seiko astron/i }).click();
    const astronBoxes = await page.locator(".hm__box").count();
    astronBoxes === 13 ? ok(`${slug}: Astron preset shows 13 boxes`) : fail(`${slug}: Astron preset shows ${astronBoxes} boxes`);
    /first sold to the public/i.test((await page.getByRole("button", { name: /seiko astron/i }).textContent()) ?? "") ? ok(`${slug}: Astron labelled "first sold to the public"`) : fail(`${slug}: Astron label missing "first sold to the public"`);
    await setRange(page, "#hm-stages", "13");
    await page.getByRole("heading", { name: /one tick a second/i }).waitFor();
    ok(`${slug}: Astron reaches one tick a second at 13 stages`);
    await audit(`${slug} astron`);

    // Marrison: divide by ten, twice; never shown as halving.
    await page.getByRole("button", { name: /marrison/i }).click();
    const chain = (await page.locator(".hm__chain").textContent()) ?? "";
    const tenBoxes = await page.locator(".hm__box").count();
    tenBoxes === 2 && /divide by 10/i.test(chain) && !/halve/i.test(chain) ? ok(`${slug}: Marrison preset = two divide-by-ten boxes, no halving`) : fail(`${slug}: Marrison chain unexpected (${tenBoxes} boxes): "${chain.slice(0, 120)}"`);
    await audit(`${slug} marrison`);

    // Mistune: 0.1 Hz → NIST's roughly 0.26 s a day, and the pendulum line.
    await page.getByRole("button", { name: /modern watch/i }).click();
    // The mistune section is open from the start: its slider, readout and pendulum line are visible.
    (await page.locator("#hm-offset").isVisible()) ? ok(`${slug}: mistune slider visible without opening anything`) : fail(`${slug}: mistune slider hidden`);
    await setRange(page, "#hm-offset", "0.1");
    const drift = (await page.locator(".hm__drift").textContent()) ?? "";
    /0\.26/.test(drift) && /NIST: roughly 0\.26/.test(drift) ? ok(`${slug}: 0.1 Hz off reads 0.26 s a day with the NIST badge`) : fail(`${slug}: drift readout unexpected: "${drift}"`);
    const more = (await page.locator(".hm__more").textContent()) ?? "";
    /one second in 10 seconds/.test(more) && /illustrative/i.test(more) ? ok(`${slug}: pendulum comparison from NIST, bars marked illustrative`) : fail(`${slug}: pendulum comparison unexpected`);
    await audit(`${slug} mistuned`);
    await shot(`${label}-3-mistuned`);

    const cont = page.getByRole("button", { name: /continue to the quiz/i });
    await cont.waitFor({ timeout: 15000 });
    await cont.click();
  },
};
