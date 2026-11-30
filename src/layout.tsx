import type { ReactNode } from 'react';
import type { Site } from './site.ts';

interface HeaderProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
}

/**
 * Static site header, included at the top of every page on a site. The brand
 * and the Index link both point at the site's index page.
 */
export function Header({ site, indexHref }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="site-header__brand" href={indexHref}>
          {site.name}
        </a>
        <nav className="site-header__nav" aria-label={`${site.name} site`}>
          <a className="site-header__link" href={indexHref}>
            Index
          </a>
        </nav>
      </div>
    </header>
  );
}

/** Static site footer, included at the bottom of every page on a site. */
export function Footer({ site }: { site: Site }) {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <span className="site-footer__text">
          {site.name} &middot; built with org-ssg
        </span>
      </div>
    </footer>
  );
}

interface PageProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
  children: ReactNode;
}

/**
 * Full page layout: static header, the page content in <main>, and the static
 * footer. Header and footer are identical on every page of the site.
 */
export function Page({ site, indexHref, children }: PageProps) {
  return (
    <>
      <Header site={site} indexHref={indexHref} />
      <main className="page__main">{children}</main>
      <Footer site={site} />
    </>
  );
}
