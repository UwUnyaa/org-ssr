import { getCurrentPage, setCurrentPage } from './spa-current-page.ts';

/**
 * Unit tests for the current-page tracker (spa-current-page.ts), in isolation.
 * The SPA's own tests (spa.test.ts) stand in for this module with jest.mock, so
 * it is exercised for real here.
 */

describe('the current page', () => {
  it('starts as the page the site booted on', () => {
    expect(getCurrentPage()).toBe(location.href);
  });

  it('reflects the page the SPA most recently swapped into the container', () => {
    setCurrentPage('http://localhost/page-two/');
    expect(getCurrentPage()).toBe('http://localhost/page-two/');
  });
});
