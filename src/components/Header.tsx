import type { Site } from '../site.ts';

export interface HeaderProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
}

/**
 * Make a site-root-relative link (such as a page's href) relative to the
 * current page. `indexHref` is the link back to the site index and always
 * ends in `index.html`; dropping that leaves the `../` prefix (or nothing)
 * that points from this page to the site root, which is where `rootHref`
 * lives.
 */
const relativize = (indexHref: string, rootHref: string): string =>
  indexHref.replace(/index\.html$/, '') + rootHref;

/**
 * Static site header, included at the top of every page on a site. The brand
 * and the Index link point at the site's index page; the nav also lists the
 * site's pages (site.pages), each linked relative to the current page, so
 * the pages can be reached from anywhere on the site.
 */
export const Header = ({ site, indexHref }: HeaderProps) => (
  <header className="site-header">
    <div className="site-header__inner">
      <a className="site-header__brand" href={indexHref}>
        {site.name}
      </a>
      <nav className="site-header__nav" aria-label={`${site.name} site`}>
        <a className="site-header__link" href={indexHref}>
          Index
        </a>
        {site.pages.map((page) => (
          <a
            key={page.href}
            className="site-header__link"
            href={relativize(indexHref, page.href)}
          >
            {page.title}
          </a>
        ))}
      </nav>
    </div>
  </header>
);

export default Header;
