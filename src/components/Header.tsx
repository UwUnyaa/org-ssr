import type { Site } from '../site.ts';

export interface HeaderProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
}

/**
 * Static site header, included at the top of every page on a site. The brand
 * and the Index link both point at the site's index page.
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
      </nav>
    </div>
  </header>
);

export default Header;
