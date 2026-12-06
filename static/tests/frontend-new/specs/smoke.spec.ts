import {expect, test} from '@playwright/test';
import {
  getPadBody,
  goToNewPad,
  writeToPad,
} from 'ep_etherpad-lite/tests/frontend-new/helper/padHelper';

test.beforeEach(async ({page}) => {
  await goToNewPad(page);
});

test.describe('ep_stats', () => {
  test('pad loads with plugin installed', async ({page}) => {
    const padBody = await getPadBody(page);
    await expect(padBody).toBeVisible();
  });

  test('author stats credit your writing to you', async ({page}) => {
    await writeToPad(page, 'MYTEXT');
    await expect(page.locator('#wordsContributed .stats')).toContainText('Me');
    // The default pad text contains a link, whose span carries a `url` class
    // alongside the author class. Character counts must ignore that class
    // rather than book it as a contributor of its own.
    await expect(page.locator('#numberOfCharsIncWS .stats')).toContainText('Me');
  });

  test('author stats ignore text the system author holds', async ({page}) => {
    // The default pad content is attributed to `a.etherpad-system`; nobody
    // wrote it, and core ships no author record for that id, so every span of
    // the welcome text used to land in an "Unknown Author" row here
    // (ether/etherpad#8044).
    await writeToPad(page, 'MYTEXT');
    // #numberOfCharsExcWS is commented out of templates/stats.html, so the
    // four rendered tables are the ones to check.
    for (const id of ['#wordsContributed', '#linesContributed',
      '#linesAsOnlyContributor', '#numberOfCharsIncWS']) {
      await expect(page.locator(`${id} .stats`)).not.toContainText('Unknown Author');
    }
  });

  test('author names render as text, not HTML', async ({browser, page}) => {
    // Author names are chosen by the visitor and persist in the pad's author
    // history, so a hostile name must never reach the stats table as markup.
    const padUrl = page.url().split('?')[0];
    const payload = '<img src=x onerror="window.__epStatsFlag=1">';
    const otherContext = await browser.newContext();
    const other = await otherContext.newPage();
    await other.goto(`${padUrl}?userName=${encodeURIComponent(payload)}`);
    await other.waitForSelector('#editorcontainer.initialized');
    await writeToPad(other, 'OTHER');

    const expectNameAsText = async () => {
      await page.waitForSelector('#editorcontainer.initialized');
      await expect(await getPadBody(page)).toContainText('OTHER');
      await writeToPad(page, 'MYTEXT');
      const cells = page.locator('#wordsContributed .stats td');
      await expect(cells.filter({hasText: payload})).toHaveCount(1);
      await expect(page.locator('#stats img')).toHaveCount(0);
      expect(await page.evaluate(() => (window as any).__epStatsFlag)).toBeUndefined();
    };

    // Other user online: the name comes from the user list.
    await page.goto(padUrl);
    await expectNameAsText();
    // Other user gone: the name comes from the pad's author history.
    await otherContext.close();
    await page.goto(padUrl);
    await expectNameAsText();
  });

  test('author colours stay inside the style property', async ({page}) => {
    await writeToPad(page, 'MYTEXT');
    // Plant a hostile colour for a historical author and a span to match it,
    // then re-render the stats panel by toggling it off and on. All in one
    // synchronous step, before the editor gets a chance to tidy the span away.
    await page.evaluate(() => {
      const w = window as any;
      w.clientVars.collab_client_vars.historicalAuthorData['a.evil'] = {
        name: 'Evil',
        color: "red'><img src=x onerror=\"window.__epStatsFlag=1\"><b x='",
      };
      w.$('iframe[name="ace_outer"]').contents().find('iframe')
          .contents().find('#innerdocbody > div').first()
          .append('<span class="author-a-evil">evil</span>');
      w.$('#options-stats').prop('checked', false).trigger('change');
      w.$('#options-stats').prop('checked', true).trigger('change');
    });
    await expect(page.locator('#wordsContributed .stats td',
        {hasText: 'Evil:'})).toHaveCount(1);
    await expect(page.locator('#stats img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__epStatsFlag)).toBeUndefined();
  });
});
