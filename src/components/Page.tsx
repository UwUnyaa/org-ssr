import type { ReactNode } from 'react';
import type { Site } from '../site.ts';
import { Header } from './Header.tsx';
import { Footer } from './Footer.tsx';

export interface PageProps {
  site: Site;
  /** Relative link from this page back to the site's index page. */
  indexHref: string;
  children: ReactNode;
}

/**
 * Full page layout: static header, the page content in <main>, and the static
 * footer. Header and footer are identical on every page of the site.
 */
export const Page = ({ site, indexHref, children }: PageProps) => (
  <>
    <Header site={site} indexHref={indexHref} />
    <main className="page__main">{children}</main>
    <Footer site={site} />
  </>
);

export default Page;
