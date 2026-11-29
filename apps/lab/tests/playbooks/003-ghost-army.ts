import type { Playbook } from "./types";

/** "Can you spot the fake army?": mark from the air, listen, then run the deception. */
export const ghostArmy: Playbook = {
  start: /start, from the air/i,
  share: /^From the air I sorted \d+ of \d+ tanks correctly\. Quiz: \d\/\d\./,
  play: async ({ page, slug, label, reducedMotion, audit, noScroll, shot, ok, fail }) => {
    // Round one: mark three tanks, then the zoom-in reveal.
    await page.getByRole("button", { name: /start, from the air/i }).click();
    const tanks = page.getByRole("button", { name: /mark as rubber/i });
    await tanks.first().waitFor();
    const n = await tanks.count();
    n >= 6 ? ok(`${slug}: ${n} markable tanks in the field`) : fail(`${slug}: only ${n} markable tanks`);
    for (const i of [0, 4, 9]) await tanks.nth(i).click();
    if ((await tanks.nth(4).getAttribute("aria-pressed")) !== "true") fail(`${slug}: marking a tank did not toggle aria-pressed`);
    await audit(`${slug} marking`);
    await noScroll(`${slug} marking`);
    await shot(`${label}-2-marking`);
    await page.getByRole("button", { name: /done marking/i }).click();
    await page.getByText(/you sorted/i).waitFor();
    // Near chance must read as the point, never as a loss.
    const head = (await page.locator("#play-heading").textContent()) ?? "";
    /german recon saw too|sharp eyes, or luck/i.test(head) ? ok(`${slug}: reveal framed as "${head.trim()}"`) : fail(`${slug}: unexpected reveal heading "${head}"`);
    if (!reducedMotion) await page.waitForTimeout(1900);
    await audit(`${slug} round-one reveal`);
    await noScroll(`${slug} round-one reveal`);
    await shot(`${label}-3-reveal`);

    // Round two: cues only on tap, with a muted visual twin, then the Viersen reveal.
    await page.getByRole("button", { name: /next: listen/i }).click();
    await page.getByText("Reconstructed radio chatter").waitFor();
    await page.getByRole("button", { name: /play engine sound/i }).click();
    await page.getByRole("button", { name: /play radio traffic/i }).click();
    (await page.locator(".radio-log li").count()) > 0 ? ok(`${slug}: radio cue shows its reconstructed transcript`) : fail(`${slug}: radio cue showed no transcript`);
    await audit(`${slug} listening`);
    await shot(`${label}-4-listen`);
    await page.getByRole("button", { name: /a division is here/i }).click();
    await page.getByText(/it was all rubber/i).waitFor();
    const viersen = (await page.locator(".play__side").textContent()) ?? "";
    /30th and 79th Infantry Divisions/.test(viersen) && /about 30 casualties/.test(viersen)
      ? ok(`${slug}: Viersen reveal names the 30th and 79th and about 30 casualties`)
      : fail(`${slug}: Viersen reveal text unexpected`);
    await audit(`${slug} round-two reveal`);
    await noScroll(`${slug} round-two reveal`);

    // Round three: tanks alone don't sell it; all three channels do.
    await page.getByRole("button", { name: /next: run the deception/i }).click();
    await page.getByRole("button", { name: /inflatable tanks/i }).click();
    await page.getByRole("button", { name: /show the analyst/i }).click();
    await page.getByText(/probably decoys/i).waitFor();
    await page.getByRole("button", { name: /recorded engines/i }).click();
    await page.getByRole("button", { name: /radio traffic/i }).click();
    await page.getByRole("button", { name: /show the analyst/i }).click();
    await page.getByText(/mark a division here/i).waitFor();
    ok(`${slug}: analyst sees decoys with tanks alone, a division with sight, sound and radio`);
    await audit(`${slug} deception verdict`);
    await noScroll(`${slug} deception`);
    await shot(`${label}-5-deceive`);
    await page.getByRole("button", { name: /continue to the quiz/i }).click();
  },
};
