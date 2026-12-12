import { describe, expect, it } from 'vitest';
import redirects from '../../public/_redirects?raw';

describe('Cloudflare Pages redirect rules', () => {
  it('301s the retired standalone calculator page to the homepage (with and without slash)', () => {
    const rules = redirects
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.split(/\s+/));
    expect(rules).toContainEqual(['/401k-paycheck-calculator/', '/', '301']);
    expect(rules).toContainEqual(['/401k-paycheck-calculator', '/', '301']);
  });

  it('never redirects sitemap.xml or robots.txt', () => {
    expect(redirects).not.toMatch(/sitemap\.xml|robots\.txt/);
  });
});
