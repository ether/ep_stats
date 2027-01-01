import {expect, test} from '@playwright/test';
import {getPadBody, goToNewPad} from 'ep_etherpad-lite/tests/frontend-new/helper/padHelper';

// On a phone the stats panel covered the pad and took every tap meant for it.
test.describe('ep_stats on a narrow screen', () => {
  test.use({viewport: {width: 390, height: 664}, hasTouch: true});

  test('the stats panel does not cover the pad', async ({page}) => {
    await goToNewPad(page);
    await expect.poll(() => page.evaluate(
        () => document.body.classList.contains('mobile-layout'))).toBe(true);
    await expect(page.locator('#stats')).toBeHidden();
    // Fails with a timeout when something intercepts the click.
    await (await getPadBody(page)).click({timeout: 5000});
  });
});

test('the stats panel still shows on a wide screen', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await goToNewPad(page);
  await expect(page.locator('#stats')).toBeVisible();
});
