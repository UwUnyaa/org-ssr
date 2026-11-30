import type { Site } from '../site.ts';

export interface FooterProps {
  site: Site;
}

/** Static site footer, included at the bottom of every page on a site. */
export const Footer = ({ site }: FooterProps) => (
  <footer className="site-footer">
    <div className="site-footer__inner">
      <span className="site-footer__text">
        {site.name} &middot; built with org-ssg
      </span>
    </div>
  </footer>
);

export default Footer;
