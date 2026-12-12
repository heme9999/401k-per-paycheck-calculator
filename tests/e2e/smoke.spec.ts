import { expect, test } from '@playwright/test';

test.describe('2027 401(k) Per-Paycheck Calculator smoke suite', () => {
  test('homepage: H1, limits line, and live calculator above the fold', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: '2027 401(k) Per Paycheck Calculator' }),
    ).toBeVisible();
    const limitsLine = page.locator('.limits-inline');
    await expect(limitsLine).toContainText('$25,500');
    await expect(limitsLine).toContainText('$34,000');
    await expect(limitsLine).toContainText('$37,250');
    await expect(limitsLine).toContainText('IRS Notice 2026-66');
    await expect(page.locator('#calc-form')).toBeVisible();

    // Ages 60–63, biweekly 26
    await page.locator('label[for="age-60to63"]').click();
    await expect(page.locator('#results-region')).toContainText('$1,432.69');
    await expect(page.locator('#results-region')).toContainText('$1,432.75');

    // Notice stays hidden on a 26-paycheck schedule
    await expect(page.locator('#extra-paycheck-notice')).toBeHidden();

    // Biweekly 27 shows the constructive-receipt notice and recalculates
    await page.locator('label[for="freq-biweekly27"]').click();
    await expect(page.locator('#extra-paycheck-notice')).toBeVisible();
    await expect(page.locator('#extra-paycheck-notice')).toContainText('26 CFR 1.451-2');
    await expect(page.locator('#results-region')).toContainText('$1,379.62');

    // FAQ <details> toggles
    const firstFaq = page.locator('.faq-list details').first();
    await firstFaq.locator('summary').click();
    await expect(firstFaq).toHaveAttribute('open', '');
  });

  test('YTD mode: $10,000 already contributed with 10 paychecks left', async ({ page }) => {
    await page.goto('/');
    await page.locator('label[for="age-under50"]').click();
    await page.locator('#ytd-current').fill('10000');
    await page.locator('#remaining-paychecks').fill('10');
    const results = page.locator('#results-region');
    await expect(results).toContainText('$15,500.00');
    await expect(results).toContainText('$1,550.00');
    await expect(results).toContainText('How this was calculated');
  });

  test('whole-percent helper and true-up warning at $150,000 salary', async ({ page }) => {
    await page.goto('/');
    await page.locator('label[for="age-under50"]').click();
    await page.locator('#gross-salary').fill('150000');
    const results = page.locator('#results-region');
    await expect(results).toContainText('17.00%');
    await expect(results).toContainText('Round down to 17%');
    await expect(results).toContainText('Round up to 18%');
    await expect(results).toContainText('paycheck 25 of 26');
    await expect(results.locator('.trueup-risk')).toBeVisible();
    await expect(results.locator('.trueup-risk a[href="/401k-match-true-up/"]')).toBeVisible();

    // Confirming a true-up downgrades the warning to an info note
    // Entering a salary auto-opens section D; make sure it is open either way.
    await page
      .locator('#employer-match-disclosure')
      .evaluate((d) => ((d as HTMLDetailsElement).open = true));
    await page.locator('label[for="trueup-yes"]').click();
    await expect(results.locator('.trueup-risk')).toHaveCount(0);
    await expect(results).toContainText('year-end true-up');
  });

  test('legacy share links restore inputs on the homepage', async ({ page }) => {
    await page.goto('/#freq=weekly&rem=52&mode=maxout&roth=0&age=under50&ytd=500&prior=500');
    await expect(page.locator('#freq-weekly')).toBeChecked();
    await expect(page.locator('#ytd-current')).toHaveValue('1,000');
    await expect(page.locator('#results-region')).toContainText('$24,500.00');
  });

  test('sitemap and robots', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()['content-type']).toMatch(/xml/);
    const xml = await sitemap.text();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).not.toContain('401k-paycheck-calculator');
    expect(xml).not.toContain('404');
    expect(xml.match(/<url>/g)).toHaveLength(15);

    const robots = await request.get('/robots.txt');
    expect(robots.headers()['content-type']).toMatch(/text\/plain/);
    expect(await robots.text()).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);

    // _redirects (Cloudflare-only) is covered by tests/engine/routing.test.ts.
  });

  test('unknown URLs return a real 404, not the homepage', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist/');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('segmented controls work and mobile sticky bar renders without overflow', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    await page.locator('label[for="freq-weekly"]').click();
    await expect(page.locator('#results-region')).toContainText('$490.38');

    if (isMobile) {
      await expect(page.locator('#mobile-sticky-bar')).toBeVisible();
      const [scrollWidth, clientWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    }
  });
});
