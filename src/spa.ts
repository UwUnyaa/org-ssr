/**
 * Minimal SPA layer for the static pages this starter generates.
 *
 * When a same-site link is clicked, the target page is fetched and its
 * `#page-content` container is swapped into the current page, with the
 * document title updated to match. Browser history is kept in sync
 * (pushState on navigation, re-fetch on back/forward) and scroll positions
 * are saved and restored per history entry.
 *
 * Everything else — external links, links to files, modifier-key clicks,
 * failed fetches — falls back to a plain browser page load, so the site
 * works without JavaScript. Meta tags of the incoming page are not synced
 * yet (only the title is); see the "Navigation" note in the README.
 *
 * One delegated listener on <document> handles every page, so links that
 * appear after a swap need no re-scanning. Pages without a #page-content
 * container (e.g. the dev server) are left untouched.
 */

const container = document.getElementById('page-content');

if (container !== null) {
  let busy = false;

  /** A plain left click with no modifier keys. */
  const isSignificant = (event: MouseEvent): boolean =>
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey;

  /** SPA boundary, set per site by the `spa-root` meta tag. */
  const siteRoot = (): string =>
    document.querySelector('meta[name="spa-root"]')?.getAttribute('content') ??
    '/';

  /**
   * True when the link points at a page of the current site.
   *
   * Deliberately no origin check here: the only caller (onClick) has
   * already refused cross-origin links, so every URL that reaches here is
   * same-origin, and only the site-root boundary can still exclude it.
   */
  const isSameSite = (href: string): boolean => {
    const url = new URL(href, location.href);
    const root = siteRoot().replace(/\/+$/, '');
    return (
      root === '' ||
      url.pathname === root ||
      url.pathname.startsWith(`${root}/`)
    );
  };

  /** Swap in the new page's content container and title. */
  const render = (doc: Document): void => {
    const next = doc.getElementById('page-content');
    if (next === null) {
      throw new Error('page has no #page-content');
    }
    document.title = doc.title;
    container.replaceChildren(...Array.from(next.children));
  };

  /** The build tag of a document: the org-ssg-build meta, or null. */
  const buildTag = (doc: Document): string | null =>
    doc.querySelector('meta[name="org-ssg-build"]')?.getAttribute('content') ??
    null;

  /**
   * True when the fetched document is from the same release as the one
   * running. The tag in the current document is the authoritative statement
   * of which release is running. "No tag" (null) is a value, so untagged
   * legacy pages keep swapping with each other, and a single tagged page
   * against an untagged one forces a full load (bootstrapping an old browser
   * into the new release).
   */
  const sameRelease = (next: Document): boolean =>
    buildTag(next) === buildTag(document);

  /** Fetch a page and parse it. Throws when it is not a usable page. */
  const load = async (url: string): Promise<Document> => {
    const response = await fetch(url, {
      headers: { Accept: 'text/html' },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('text/html')) {
      throw new Error('not an HTML page');
    }
    const html = await response.text();
    return new DOMParser().parseFromString(html, 'text/html');
  };

  /** A full browser page load, when the SPA swap is not possible. */
  const fallback = (url: string): void => {
    location.assign(url);
  };

  /** SPA navigation: save scroll, fetch, swap, add a history entry. */
  const visit = async (url: string): Promise<void> => {
    if (busy) {
      return;
    }
    busy = true;
    try {
      const state = history.state as { scroll?: number } | null;
      history.replaceState({ ...state, scroll: window.scrollY }, '');
      const next = await load(url);
      if (!sameRelease(next)) {
        // A new release is out: a full load, so the new script/styles run.
        fallback(url);
        return;
      }
      render(next);
      history.pushState({ scroll: 0 }, '', url);
      const hash = new URL(url, location.href).hash;
      if (hash.length > 1) {
        document.getElementById(hash.slice(1))?.scrollIntoView();
      } else {
        window.scrollTo(0, 0);
      }
    } catch {
      // A fetch failure or a page with no #page-content: let the browser
      // load the page for real.
      fallback(url);
    } finally {
      busy = false;
    }
  };

  /** Back/forward: re-render the current URL and restore scroll. */
  const restore = async (): Promise<void> => {
    if (busy) {
      return;
    }
    busy = true;
    try {
      const state = history.state as { scroll?: number } | null;
      const next = await load(location.href);
      if (!sameRelease(next)) {
        // A new release is out: a full load, so the new script/styles run.
        fallback(location.href);
        return;
      }
      render(next);
      window.scrollTo(0, state?.scroll ?? 0);
    } catch {
      // A failed restore (fetch error or no #page-content): stay put, as a
      // failed back/forward is not a reason to force a page load.
    } finally {
      busy = false;
    }
  };

  const onClick = (event: MouseEvent): void => {
    if (!isSignificant(event)) {
      return;
    }
    const target = event.target;
    const link =
      target instanceof Element
        ? target.closest<HTMLAnchorElement>('a[href]')
        : null;
    if (link === null) {
      return;
    }
    if (link.target === '_blank') {
      return;
    }
    if (link.hasAttribute('download')) {
      return;
    }
    if (link.closest('[data-spa="false"]') !== null) {
      return;
    }

    // The a[href] selector above guarantees the anchor has an href, so
    // link.href is a fully resolved absolute URL.
    const url = new URL(link.href);
    if (url.origin !== location.origin) {
      return;
    }

    // A same-document link (e.g. an in-page anchor): let the browser do it.
    if (url.pathname === location.pathname && url.search === location.search) {
      return;
    }
    if (!isSameSite(url.href)) {
      return;
    }

    event.preventDefault();
    void visit(url.href);
  };

  document.addEventListener('click', onClick);
  window.addEventListener('popstate', () => {
    void restore();
  });
}
