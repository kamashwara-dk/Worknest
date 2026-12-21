import { expect, type Page } from '@playwright/test';

/** Small phones to large monitors, upright and on their side. */
const SIZES = [
  [320, 568], [568, 320], [390, 844], [844, 390], [768, 1024], [1024, 768], [820, 1180], [1180, 820], [1440, 900], [2560, 1440],
];

/** Turns the open page through every size and checks that nothing runs off the side. */
export async function expectFitsEveryScreen(page: Page, name: string) {
  const original = page.viewportSize()!;
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(
      () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      { message: `${name} at ${width}×${height}`, timeout: 3_000 },
    ).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize(original);
}
