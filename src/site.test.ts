import { SITE_NAME, formatDate, site } from './site.ts';

describe('site', () => {
  it('exposes the site name', () => {
    expect(SITE_NAME).toBe('org-ssg');
    expect(site.name).toBe(SITE_NAME);
  });

  it('formats ISO dates as medium-style display strings', () => {
    expect(formatDate('2026-11-30T12:00:00.000Z')).toBe('Nov 30, 2026');
  });
});
