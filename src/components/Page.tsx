import type { ReactNode } from 'react';
import { formatDate, type Site } from '../site.ts';
import { Header } from './Header.tsx';
import { Footer } from './Footer.tsx';

export interface PageProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
  /**
   * ISO date of the page (an entry's write time). When set, it is shown as
   * a kicker line above the page content.
   */
  date?: string;
  children: ReactNode;
}

/**
 * Full page layout: static header, the page content in <main>, and the static
 * footer. Header and footer are identical on every page of the site.
 */
export const Page = ({ site, indexHref, date, children }: PageProps) => (
  <>
    <Header site={site} indexHref={indexHref} />
    <main className="page__main">
      {date !== undefined && (
        <p className="page__date">
          <time dateTime={date}>{formatDate(date)}</time>
        </p>
      )}
      {children}
    </main>
    <Footer site={site} />
  </>
);

export default Page;
