import type { Playbook } from "./types";

/** "Can you fly an unstable jet?": computer off (fight a gust), then computer on (shake the stick). */
export const x29: Playbook = {
  start: /start, computer off/i,
  share: /I survived \d+\.\d s flying the X-29 without a computer\. Quiz: \d\/\d\./,
  play: async ({ page, slug, label, touch, audit, noScroll, shot, ok, fail }) => {
    // Round one: computer off. Let the gust hit, then fight it a little (drag on touch, keys on desktop).
    await page.getByRole("button", { name: /start, computer off/i }).click();
    await page.waitForTimeout(1900);
    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();
    if (touch && box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 30, { steps: 4 });
      await shot(`${label}-2-flying`);
      await page.mouse.up();
    } else {
      await page.keyboard.down("ArrowUp");
      await shot(`${label}-2-flying`);
      await page.waitForTimeout(150);
      await page.keyboard.up("ArrowUp");
    }
    await audit(`${slug} flying (computer off)`);
    await page.getByText(/you lasted|you held it/i).waitFor({ timeout: 15000 });
    await audit(`${slug} round-one result`);
    await noScroll(`${slug} result`);
    await shot(`${label}-3-result`);

    // Round two: computer on, shake the stick, it must not crash.
    await page.getByRole("button", { name: /computer on/i }).click();
    await page.getByRole("button", { name: /start, computer on/i }).click();
    for (let i = 0; i < 18; i++) {
      const key = i % 2 ? "ArrowUp" : "ArrowDown";
      await page.keyboard.down(key);
      await page.waitForTimeout(120);
      await page.keyboard.up(key);
      if (i === 12) await shot(`${label}-4-fbw`);
    }
    await audit(`${slug} flying (computer on)`);
    if (await page.getByText("Lost it.").count()) fail(`${slug}: jet crashed with the computer on`);
    else ok(`${slug}: computer held the jet while the stick was shaken`);
    const cont = page.getByRole("button", { name: /continue to the quiz/i });
    await cont.waitFor({ timeout: 8000 });
    await cont.click();
  },
};
