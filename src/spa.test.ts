import { setCurrentPage } from './spa-current-page.ts';
import { waitFor } from '@testing-library/dom';

/**
 * The SPA's "current page" (see spa-current-page.ts) is module state that
 * persists across tests in a single module instance. The suite stands in for
 * it so each scenario can start from a known "current page" instead of
 * inheriting the previous test's state, and so the page the SPA believes it is
 * on stays under the test's control.
 */
jest.mock('./spa-current-page.ts', () => {
  let currentPage = '/';
  return {
    getCurrentPage: (): string => currentPage,
    setCurrentPage: (url: string): void => {
      currentPage = url;
    },
  };
});

/**
 * Tests for the SPA layer (spa.ts).
 *
 * spa.ts wires itself up at import time and only installs its listeners
 * when a #page-content container exists (pages without one, e.g. the dev
 * server, are left untouched — see spa-no-container.test.ts), so the
 * container is created before the module is imported (beforeAll).
 *
 * jsdom cannot actually navigate, and location.assign is unforgeable, so
 * the SPA's fallback to a full page load is detected through the
 * "Not implemented: navigation" error jsdom reports on the virtual
 * console, which jest forwards to console.error.
 */

/**
 * A page as the SPA loads one: a document with a #page-content container.
 * When `buildTag` is given, the page carries the org-ssg-build meta (the
 * release tag the SPA compares against the running page).
 */
const pageHtml = (
  title: string,
  content: string,
  withContainer = true,
  buildTag: string | null = null,
): string =>
  `<!doctype html><html><head>` +
  (buildTag !== null
    ? `<meta name="org-ssg-build" content="${buildTag}">`
    : '') +
  `<title>${title}</title></head><body>` +
  (withContainer ? `<div id="page-content">${content}</div>` : content) +
  `</body></html>`;

/** Set (or clear, with null) the release tag on the running document. */
const setBuildTag = (tag: string | null): void => {
  document.head.querySelector('meta[name="org-ssg-build"]')?.remove();
  if (tag !== null) {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'org-ssg-build');
    meta.setAttribute('content', tag);
    document.head.appendChild(meta);
  }
};

/** Fetch response variations, to exercise the SPA's failure paths. */
type ResponseOptions = { status?: number; contentType?: string | null };

/** A minimal fetch Response, as consumed by spa.ts (ok/status/headers/text). */
const response = (html: string, options: ResponseOptions = {}) => {
  const status = options.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string): string | null =>
        name.toLowerCase() === 'content-type'
          ? options.contentType === undefined
            ? 'text/html; charset=utf-8'
            : options.contentType
          : null,
    },
    text: async () => html,
  };
};

/**
 * Fallback page loads attempted so far (see the file note). jsdom raises
 * the error from its own realm, so match on shape, not instanceof.
 */
const fallbackCalls = (spy: jest.SpyInstance): number =>
  spy.mock.calls.filter(([first]) => {
    if (first === null || typeof first !== 'object') {
      return false;
    }
    const error = first as { type?: string; message?: string };
    return (
      error.type === 'not implemented' &&
      error.message?.includes('Not implemented: navigation') === true
    );
  }).length;

/** Let pending promises and timers settle, before asserting negatives. */
const flush = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 10);
  });

/** Dispatch a delegated click on the given target and return the event. */
const click = (target: Node, init: MouseEventInit = {}): MouseEvent => {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
};

/** Add a link inside the page content: the SPA's click target. */
const link = (
  href: string,
  attributes: Record<string, string> = {},
): HTMLAnchorElement => {
  const anchor = document.createElement('a');
  anchor.setAttribute('href', href);
  for (const [name, value] of Object.entries(attributes)) {
    anchor.setAttribute(name, value);
  }
  anchor.textContent = 'Go';
  container.appendChild(anchor);
  return anchor;
};

/** A click the SPA must leave to the browser (see onClick in spa.ts). */
const expectIgnored = async (event: MouseEvent): Promise<void> => {
  expect(event.defaultPrevented).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
  // jsdom still attempts the browser's default navigation, reporting its
  // "Not implemented" error on a later macrotask. Absorb it here so it is
  // recorded on this test's spy (cleared in beforeEach) rather than the
  // next test's, where the fallback assertions would misread it.
  await flush();
};

const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');

let container!: HTMLDivElement;

let fetchMock: jest.Mock;
let scrollToMock: jest.Mock;
let scrollIntoViewMock: jest.Mock;
let consoleErrorSpy: jest.SpyInstance;
let replaceStateSpy: jest.SpyInstance;
let pushStateSpy: jest.SpyInstance;

beforeAll(async () => {
  document.head.innerHTML = '';
  document.body.innerHTML = '<div id="page-content"><p>Home</p></div>';
  container = document.getElementById('page-content') as HTMLDivElement;
  await import('./spa.ts');
});

beforeEach(() => {
  // Back to the home page, as the site would serve it.
  window.history.replaceState(null, '', '/');
  // The SPA's "current page" persists across tests in a single module instance;
  // reset it to the (home) page so each scenario starts from a known "current
  // page" rather than inheriting the previous test's state.
  setCurrentPage('/');
  document.title = 'Home';
  container.innerHTML = '<p>Home</p>';
  const spaRoot = document.head.querySelector('meta[name="spa-root"]');
  if (spaRoot !== null) {
    spaRoot.remove();
  }
  setBuildTag(null);

  fetchMock = jest.fn();
  (globalThis as { fetch?: unknown }).fetch = fetchMock;
  scrollToMock = jest.fn();
  window.scrollTo = scrollToMock;
  scrollIntoViewMock = jest.fn();
  Element.prototype.scrollIntoView = scrollIntoViewMock;
  consoleErrorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation(() => undefined);
  replaceStateSpy = jest.spyOn(window.history, 'replaceState');
  pushStateSpy = jest.spyOn(window.history, 'pushState');
  // Re-spies return the same mock, so clear calls from prior tests.
  replaceStateSpy.mockClear();
  pushStateSpy.mockClear();
  consoleErrorSpy.mockClear();
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
  delete (globalThis as { fetch?: unknown }).fetch;
  if (originalScrollY !== undefined) {
    Object.defineProperty(window, 'scrollY', originalScrollY);
  }
});

describe('same-site navigation', () => {
  it('swaps in the new page, sets the title and adds a history entry', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>')),
    );
    const anchor = link('/page-two/');
    const event = click(anchor);
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));

    expect(event.defaultPrevented).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('http://localhost/page-two/', {
      headers: { Accept: 'text/html' },
    });
    expect(document.title).toBe('Page two');
    expect(container).toHaveTextContent('Page two');
    expect(window.location.href).toBe('http://localhost/page-two/');
    expect(pushStateSpy).toHaveBeenCalledWith(
      { scroll: 0 },
      '',
      'http://localhost/page-two/',
    );
    expect(fallbackCalls(consoleErrorSpy)).toBe(0);
  });

  it('handles clicks on a link inner element, via delegation', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>')),
    );
    const anchor = link('/page-two/');
    const inner = document.createElement('span');
    inner.textContent = 'Go';
    anchor.replaceChildren(inner);
    const event = click(inner);
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());

    expect(event.defaultPrevented).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('saves the current scroll position in history first', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>')),
    );
    Object.defineProperty(window, 'scrollY', {
      get: () => 250,
      configurable: true,
    });
    link('/page-two/');
    click(container.querySelector('a')!);
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());

    expect(replaceStateSpy).toHaveBeenCalledWith({ scroll: 250 }, '');
  });

  it('scrolls the target element into view for fragment links', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Top</p><h2 id="notes">Notes</h2>')),
    );
    link('/page-two/#notes');
    click(container.querySelector('a')!);
    await waitFor(() => expect(scrollIntoViewMock).toHaveBeenCalledTimes(1));

    expect(scrollIntoViewMock.mock.instances[0]).toBe(
      document.getElementById('notes'),
    );
    expect(scrollToMock).not.toHaveBeenCalled();
  });

  it('navigates even when the fragment is not on the page', async () => {
    fetchMock.mockResolvedValue(response(pageHtml('Page two', '<p>Top</p>')));
    link('/page-two/#missing');
    click(container.querySelector('a')!);
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());

    expect(scrollIntoViewMock).not.toHaveBeenCalled();
    expect(scrollToMock).not.toHaveBeenCalled();
  });

  it('ignores a second click while a navigation is in flight', async () => {
    let release!: (value: unknown) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const anchor = link('/page-two/');
    click(anchor);
    click(anchor);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    release(response(pageHtml('Page two', '<p>Page two</p>')));
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalledTimes(1));

    // Once the first navigation settled, clicks work again.
    fetchMock.mockResolvedValue(
      response(pageHtml('Page three', '<p>Page three</p>')),
    );
    link('/page-three/');
    click(container.querySelector('a')!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});

describe('site boundary (spa-root meta tag)', () => {
  const setSiteRoot = (content: string): void => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'spa-root');
    meta.setAttribute('content', content);
    document.head.appendChild(meta);
  };

  it('navigates to pages under the root', async () => {
    setSiteRoot('/sub/');
    fetchMock.mockResolvedValue(response(pageHtml('Sub page', '<p>Sub</p>')));
    const event = click(link('/sub/page/'));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));

    expect(event.defaultPrevented).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('navigates to the root itself', async () => {
    setSiteRoot('/sub/');
    fetchMock.mockResolvedValue(response(pageHtml('Sub', '<p>Sub</p>')));
    const event = click(link('/sub'));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));

    expect(event.defaultPrevented).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('leaves pages outside the root to the browser', async () => {
    setSiteRoot('/sub/');
    await expectIgnored(click(link('/other/')));
  });
});

describe('fallback to a full page load', () => {
  const cases: Array<[string, ResponseOptions]> = [
    ['an HTTP error', { status: 500 }],
    ['a non-HTML response', { contentType: 'application/json' }],
    ['a response with no content-type', { contentType: null }],
  ];

  it.each(cases)('falls back with %s', async (_label, options) => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>'), options),
    );
    const event = click(link('/page-two/'));
    await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

    expect(event.defaultPrevented).toBe(true);
    expect(pushStateSpy).not.toHaveBeenCalled();
    expect(scrollToMock).not.toHaveBeenCalled();
    expect(document.title).toBe('Home');
    expect(container).toHaveTextContent('Home');
  });

  it('falls back when the page has no #page-content', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>', false)),
    );
    const event = click(link('/page-two/'));
    await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

    expect(event.defaultPrevented).toBe(true);
    expect(pushStateSpy).not.toHaveBeenCalled();
    expect(document.title).toBe('Home');
    expect(container).toHaveTextContent('Home');
  });
});

describe('ignored clicks', () => {
  const cases: Array<[string, MouseEventInit]> = [
    ['a right click', { button: 2 }],
    ['a meta-key click', { metaKey: true }],
    ['a ctrl-key click', { ctrlKey: true }],
    ['a shift-key click', { shiftKey: true }],
    ['an alt-key click', { altKey: true }],
  ];

  it.each(cases)('leaves %s to the browser', async (_label, init) => {
    await expectIgnored(click(link('/page-two/'), init));
  });

  it('leaves clicks on non-links to the browser', async () => {
    await expectIgnored(click(container.querySelector('p')!));
  });

  it('leaves clicks on non-element targets to the browser', async () => {
    const anchor = link('/page-two/');
    const text = document.createTextNode('Go');
    anchor.appendChild(text);
    await expectIgnored(click(text));
  });

  it('leaves target=_blank links to the browser', async () => {
    await expectIgnored(click(link('/page-two/', { target: '_blank' })));
  });

  it('leaves download links to the browser', async () => {
    await expectIgnored(click(link('/file.pdf', { download: '' })));
  });

  it('leaves links inside [data-spa="false"] to the browser', async () => {
    const anchor = link('/page-two/');
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-spa', 'false');
    container.replaceChildren(wrapper);
    wrapper.appendChild(anchor);
    await expectIgnored(click(anchor));
  });

  it('leaves external links to the browser', async () => {
    await expectIgnored(click(link('https://example.com/page/')));
  });

  it('lets the browser handle same-document links', async () => {
    await expectIgnored(click(link('#section')));
  });
});

describe('back and forward (popstate)', () => {
  it('re-renders the current page and restores the scroll position', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>')),
    );
    window.history.replaceState({ scroll: 250 }, '', '/page-two/');
    window.dispatchEvent(new Event('popstate'));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 250));

    expect(fetchMock).toHaveBeenCalledWith('http://localhost/page-two/', {
      headers: { Accept: 'text/html' },
    });
    expect(document.title).toBe('Page two');
    expect(container).toHaveTextContent('Page two');
    expect(pushStateSpy).not.toHaveBeenCalled();
  });

  it('restores scroll to the top without a saved position', async () => {
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>')),
    );
    window.history.replaceState(null, '', '/page-two/');
    window.dispatchEvent(new Event('popstate'));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));
  });

  it('forces a full reload when the page cannot be loaded', async () => {
    // A flaky-connection case: back/forward already moved the URL to the
    // target page, so a failed re-fetch must force a reload (which re-fetches
    // it) rather than leaving the previous page's content in the container.
    fetchMock.mockResolvedValue(
      response(pageHtml('Page two', '<p>Page two</p>'), { status: 500 }),
    );
    window.history.replaceState({ scroll: 250 }, '', '/page-two/');
    window.dispatchEvent(new Event('popstate'));
    await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

    expect(document.title).toBe('Home');
    expect(scrollToMock).not.toHaveBeenCalled();
  });

  it('ignores a popstate while a restore is in flight', async () => {
    let release!: (value: unknown) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    window.history.replaceState({ scroll: 10 }, '', '/page-two/');
    window.dispatchEvent(new Event('popstate'));
    window.dispatchEvent(new Event('popstate'));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    release(response(pageHtml('Page two', '<p>Page two</p>')));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 10));
  });

  it('leaves fragment traversals (in-page anchor clicks) to the browser', async () => {
    // The SPA is on /page-two/ (as after a visit). The user clicks an
    // in-page anchor: the browser makes a same-document navigation — a
    // browser-made history entry (null state) with a fragment — and, per
    // the spec, fires popstate. The SPA must not re-fetch, re-render, or
    // touch the scroll the browser has already set.
    fetchMock.mockResolvedValue(
      response(
        pageHtml('Page two', '<p>Page two</p><h2 id="notes">Notes</h2>'),
      ),
    );
    click(link('/page-two/'));
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());
    const fetches = fetchMock.mock.calls.length;
    const scrolls = scrollToMock.mock.calls.length;

    window.history.pushState(null, '', '/page-two/#notes');
    window.dispatchEvent(new Event('popstate'));
    await flush();

    expect(fetchMock.mock.calls.length).toBe(fetches);
    expect(scrollToMock.mock.calls.length).toBe(scrolls);
    expect(document.title).toBe('Page two');
  });

  it('treats a back-off-fragment traversal as the same page, too', async () => {
    // Being on the page after a visit, a forward fragment traversal and then
    // the browser moving back to the un-fragmented page (a non-null-state,
    // no-hash entry) are all the same page: the container already has the
    // content, so the back step must not re-fetch either.
    fetchMock.mockResolvedValue(
      response(
        pageHtml('Page two', '<p>Page two</p><h2 id="notes">Notes</h2>'),
      ),
    );
    click(link('/page-two/'));
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());

    window.history.pushState(null, '', '/page-two/#notes');
    window.dispatchEvent(new Event('popstate'));
    await flush();
    const fetches = fetchMock.mock.calls.length;
    const scrolls = scrollToMock.mock.calls.length;

    window.history.replaceState({ scroll: 0 }, '', '/page-two/');
    window.dispatchEvent(new Event('popstate'));
    await flush();

    expect(fetchMock.mock.calls.length).toBe(fetches);
    expect(scrollToMock.mock.calls.length).toBe(scrolls);
    expect(document.title).toBe('Page two');
  });

  it('still re-renders and restores when the traversal changes the page', async () => {
    fetchMock.mockResolvedValue(
      response(
        pageHtml('Page two', '<p>Page two</p><h2 id="notes">Notes</h2>'),
      ),
    );
    click(link('/page-two/'));
    await waitFor(() => expect(pushStateSpy).toHaveBeenCalled());

    // A fragment traversal on the same page is left alone...
    window.history.pushState(null, '', '/page-two/#notes');
    window.dispatchEvent(new Event('popstate'));
    await flush();

    // ...but a traversal to a different page still re-renders and restores
    // the saved scroll.
    window.history.replaceState({ scroll: 40 }, '', '/');
    window.dispatchEvent(new Event('popstate'));
    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 40));
  });
});

describe('release boundary (org-ssg-build tag)', () => {
  /**
   * A release mismatch means the running script/styles/shell are stale: the
   * SPA must do a full page load (a fallback), not a swap — so no history
   * entry, no scroll, and the DOM left untouched.
   */
  const assertFullLoad = (): void => {
    expect(pushStateSpy).not.toHaveBeenCalled();
    expect(scrollToMock).not.toHaveBeenCalled();
    expect(scrollIntoViewMock).not.toHaveBeenCalled();
    expect(document.title).toBe('Home');
    expect(container).toHaveTextContent('Home');
  };

  /** A same-release navigation swaps the page in, as today. */
  const assertSwap = (title: string, body: string): void => {
    expect(document.title).toBe(title);
    expect(container).toHaveTextContent(body);
    expect(fallbackCalls(consoleErrorSpy)).toBe(0);
  };

  describe('click navigation (visit)', () => {
    it('full-loads when the target is from a different release', async () => {
      setBuildTag('release-a');
      fetchMock.mockResolvedValue(
        response(pageHtml('Page two', '<p>Page two</p>', true, 'release-b')),
      );
      const event = click(link('/page-two/'));
      await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

      expect(event.defaultPrevented).toBe(true);
      assertFullLoad();
    });

    it('swaps when the target is from the same release', async () => {
      setBuildTag('release-a');
      fetchMock.mockResolvedValue(
        response(pageHtml('Page two', '<p>Page two</p>', true, 'release-a')),
      );
      click(link('/page-two/'));
      await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));

      assertSwap('Page two', 'Page two');
      expect(pushStateSpy).toHaveBeenCalledTimes(1);
    });

    it('swaps when neither page carries a tag (legacy)', async () => {
      fetchMock.mockResolvedValue(response(pageHtml('Page two', '<p>Two</p>')));
      click(link('/page-two/'));
      await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 0));

      assertSwap('Page two', 'Two');
    });

    it('full-loads when only the target carries a tag', async () => {
      fetchMock.mockResolvedValue(
        response(pageHtml('Page two', '<p>Page two</p>', true, 'release-a')),
      );
      click(link('/page-two/'));
      await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

      assertFullLoad();
    });

    it('full-loads when only the current page carries a tag', async () => {
      setBuildTag('release-a');
      fetchMock.mockResolvedValue(response(pageHtml('Page two', '<p>Two</p>')));
      click(link('/page-two/'));
      await waitFor(() => expect(fallbackCalls(consoleErrorSpy)).toBe(1));

      assertFullLoad();
    });
  });

  describe('back/forward (restore)', () => {
    it('does not swap a page from a different release (full-loads instead)', async () => {
      setBuildTag('release-a');
      // A valid page, but from a different release: the release rule must keep
      // the SPA from swapping it in. (The full load is a same-URL reload, not
      // separately detectable in jsdom — the observable contract is no swap.)
      fetchMock.mockResolvedValue(
        response(pageHtml('Page two', '<p>Page two</p>', true, 'release-b')),
      );
      window.history.replaceState({ scroll: 250 }, '', '/page-two/');
      window.dispatchEvent(new Event('popstate'));
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      assertFullLoad();
    });

    it('re-renders when the page is from the same release', async () => {
      setBuildTag('release-a');
      fetchMock.mockResolvedValue(
        response(pageHtml('Page two', '<p>Page two</p>', true, 'release-a')),
      );
      window.history.replaceState({ scroll: 250 }, '', '/page-two/');
      window.dispatchEvent(new Event('popstate'));
      await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 250));

      assertSwap('Page two', 'Page two');
    });

    it('re-renders when neither page carries a tag (legacy)', async () => {
      fetchMock.mockResolvedValue(response(pageHtml('Page two', '<p>Two</p>')));
      window.history.replaceState({ scroll: 250 }, '', '/page-two/');
      window.dispatchEvent(new Event('popstate'));
      await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith(0, 250));

      assertSwap('Page two', 'Two');
    });

    it('does not swap a page tagged differently from the running one', async () => {
      setBuildTag('release-a');
      // The current page is tagged, the fetched one is not (one-tagged case):
      // the release rule keeps the SPA from swapping it in.
      fetchMock.mockResolvedValue(response(pageHtml('Page two', '<p>Two</p>')));
      window.history.replaceState({ scroll: 250 }, '', '/page-two/');
      window.dispatchEvent(new Event('popstate'));
      await flush();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      assertFullLoad();
    });
  });
});
