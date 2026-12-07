# 401(k) Per Paycheck Calculator

Official IRS Notice 2026-66 Limits Calculator.

## Moving to a custom domain

The production origin is set in exactly one place: `SITE_URL` in `astro.config.mjs`.
Canonical tags, `robots.txt`, `sitemap.xml` and schema URLs all derive from it.

1. Buy the domain and add it under Cloudflare Pages → project → **Custom domains**.
2. Change `SITE_URL` in `astro.config.mjs`, push, and confirm the new origin appears in
   `view-source:` canonical tags and in `/sitemap.xml`.
3. 301-redirect the old host to the new one, path preserved. Pages `_redirects` cannot match
   on hostname, so use Cloudflare **Bulk Redirects**:
   `401k-per-paycheck-calculator.pages.dev` → `https://<new-domain>`, with
   *preserve path suffix* and *preserve query string* enabled, status 301.
4. In Google Search Console: verify the new domain (DNS), submit the new sitemap, then use
   **Settings → Change of address** on the old `pages.dev` property.
5. Keep the redirect in place permanently.

## Annual update (each fall)

When the IRS publishes next year's limits (2027 limits: November 12, 2026), add the new year to
`src/config/limits.ts`, update `CURRENT_YEAR` and `SITE.lastUpdated` in `src/config/site.ts`,
re-check every guide's hard-coded figures against the new notice, and publish the same day.
