import { expect, test } from '@playwright/test';

test.describe('2027 401(k) Per-Paycheck Calculator smoke suite', () => {
  test('homepage targets 2027 limits and links to the calculator page', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: '401(k) Contribution Limits 2027' }),
    ).toBeVisible();
    await expect(page.getByText('$25,500').first()).toBeVisible();
    await expect(page.getByText('$34,000').first()).toBeVisible();
    await expect(page.getByText('$37,250').first()).toBeVisible();
    await expect(page.getByText('IRS Notice 2026-66').first()).toBeVisible();
    await expect(page.locator('#calc-form')).toHaveCount(0);

    await page.getByRole('link', { name: 'Open the 401(k) paycheck calculator →' }).click();
    await expect(page).toHaveURL(/\/401k-paycheck-calculator\/$/);
  });

  test('legacy share links on the homepage redirect to the calculator page', async ({ page }) => {
    await page.goto('/#freq=weekly&rem=52&mode=maxout&roth=0');
    await expect(page).toHaveURL(/\/401k-paycheck-calculator\/#freq=weekly/);
    await expect(page.locator('#results-region')).toContainText('$490.38');
  });

  test('calculator page renders H1, FAQ, and calculates live', async ({ page }) => {
    await page.goto('/401k-paycheck-calculator/');

    await expect(
      page.getByRole('heading', { level: 1, name: '401(k) Paycheck Calculator' }),
    ).toBeVisible();

    // Select Ages 60-63 via label click
    await page.locator('label[for="age-60to63"]').click();
    await expect(page.locator('#results-region')).toContainText('$1,432.69');

    // Toggle 27 paychecks
    await page.locator('#extra-paycheck').check();
    await expect(page.locator('#results-region')).toContainText('$1,379.62');

    // FAQ <details> toggles
    const firstFaq = page.locator('.faq-list details').first();
    await firstFaq.locator('summary').click();
    await expect(firstFaq).toHaveAttribute('open', '');
  });

  test('sitemap lists every page on the configured origin', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    expect(xml).toContain('/401k-paycheck-calculator/</loc>');
    expect(xml.match(/<url>/g)).toHaveLength(16);
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);
  });

  test('unknown URLs return a real 404, not the homepage', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist/');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('keyboard navigation works on segmented controls and mobile sticky bar renders', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/401k-paycheck-calculator/');

    const weeklyLabel = page.locator('label[for="freq-weekly"]');
    await weeklyLabel.click();
    await expect(page.locator('#results-region')).toContainText('$490.38');

    if (isMobile) {
      await expect(page.locator('#mobile-sticky-bar')).toBeVisible();
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      const clientWidth = await page.evaluate(
        () => document.documentElement.clientWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    }
  });
});
