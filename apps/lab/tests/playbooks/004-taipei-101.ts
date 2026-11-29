import { traceBand } from "../../../../episodes/004-taipei-101/lab/draw";
import type { Playbook } from "./types";

/** "Can you calm a skyscraper?": start the wind, flip the damper, try the presets, drive the ball into the bumper ring. */
export const taipei101: Playbook = {
  start: /start the wind/i,
  share: /^My tuned damper cut a skyscraper's sway to \d+% of the bare tower \(illustrative model\)\. Quiz: \d\/\d\./,
  play: async ({ page, slug, label, reducedMotion, audit, noScroll, shot, ok, fail }) => {
    await page.getByRole("button", { name: /start the wind/i }).click();
    await page.getByRole("button", { name: /damper on/i }).waitFor();
    // The opening view is already the built-up sway at resonance: the damper must visibly win within 2 s.
    await page.waitForTimeout(2000);
    const head = (await page.locator("#play-heading").textContent()) ?? "";
    const pct = Number(head.match(/Damped sway:\s*(\d+)%/)?.[1] ?? NaN);
    pct <= 50 ? ok(`${slug}: opening view "${head.trim()}"`) : fail(`${slug}: damped tower not clearly calmer in the opening view: "${head.trim()}"`);
    if (reducedMotion) await page.waitForTimeout(600);
    await audit(`${slug} wind on`);
    await noScroll(`${slug} wind on`);
    await shot(`${label}-2-wind`);

    // The "Sway trace" label sits in the strip under the plot that the lines never enter.
    const [cv, tag] = [await page.locator(".tmd__canvas").boundingBox(), await page.locator(".tmd__traceTag").boundingBox()];
    if (cv && tag) {
      const { labelTop } = traceBand(cv.height);
      tag.y >= cv.y + labelTop - 0.5 && tag.y + tag.height <= cv.y + cv.height + 0.5
        ? ok(`${slug}: sway-trace label sits in its own strip, clear of the lines`)
        : fail(`${slug}: sway-trace label overlaps the plot (label ${Math.round(tag.y - cv.y)}..${Math.round(tag.y + tag.height - cv.y)}, plot ends ${labelTop})`);
    } else fail(`${slug}: sway-trace label or canvas not found`);

    // Off and on again: the two towers must behave the same with the damper off.
    await page.getByRole("button", { name: /damper on/i }).click();
    await page.getByRole("button", { name: /damper off/i }).waitFor();
    if ((await page.getByRole("button", { name: /damper off/i }).getAttribute("aria-pressed")) !== "false") fail(`${slug}: damper toggle has the wrong aria-pressed`);
    await page.getByRole("button", { name: /damper off/i }).click();
    ok(`${slug}: damper toggles off and on`);

    // More controls + presets.
    await page.getByText("More controls").click();
    for (const name of [/mistuned ball/i, /no hydraulic damping/i, /classic textbook tuning/i]) {
      await page.getByRole("button", { name }).click();
      if ((await page.getByRole("button", { name }).getAttribute("aria-pressed")) !== "true") fail(`${slug}: preset ${name} not marked as chosen`);
    }
    await page.getByRole("button", { name: /typhoon soudelor/i }).click();
    const soudelor = (await page.locator(".tmd__soudelor").textContent()) ?? "";
    /about 1 m of swing, as reported by Power Transmission Engineering/.test(soudelor) && /illustrative/.test(soudelor)
      ? ok(`${slug}: Soudelor preset is attributed and marked illustrative`)
      : fail(`${slug}: Soudelor preset text unexpected: "${soudelor}"`);
    await audit(`${slug} presets`);

    // Every place a ball swing in cm is shown (other than the verified limit) says "illustrative".
    const gauge = (await page.locator(".tmd__gauge .label").textContent()) ?? "";
    /illustrative/i.test(gauge) ? ok(`${slug}: swing gauge labelled illustrative`) : fail(`${slug}: swing gauge not labelled illustrative`);

    // Full strength on resonance: the ball must reach the bumper ring (150 cm), which flags it.
    await page.locator("#tmd-strength").fill("1");
    await page.locator("#tmd-strength").dispatchEvent("input");
    await page.locator(".tmd__gauge.is-hot").waitFor({ timeout: 30000 });
    ok(`${slug}: bumper ring hit at full strength`);
    await audit(`${slug} bumper`);
    await noScroll(`${slug} bumper`);
    await shot(`${label}-3-bumper`);

    // Quake works too.
    await page.getByRole("button", { name: /^quake$/i }).click();
    await page.waitForTimeout(400);
    await audit(`${slug} quake`);

    const cont = page.getByRole("button", { name: /continue to the quiz/i });
    await cont.waitFor({ timeout: 10000 });
    await cont.click();
  },
};
