import { render, screen } from '@testing-library/react';
import { Page } from './Page.tsx';
import type { Site } from '../site.ts';

const site: Site = {
  name: 'Test Site',
  entries: [],
  pages: [],
};

describe('Page', () => {
  it('renders the header, date kicker, content and footer', () => {
    render(
      <Page site={site} indexHref="index.html" date="2026-11-30T12:00:00.000Z">
        <p>Page body</p>
      </Page>,
    );

    const brand = screen.getByRole('link', { name: 'Test Site' });
    expect(brand).toHaveAttribute('href', 'index.html');
    expect(screen.getByRole('main')).toHaveTextContent('Page body');
    expect(screen.getByText('Nov 30, 2026')).toHaveAttribute(
      'datetime',
      '2026-11-30T12:00:00.000Z',
    );
  });

  it('omits the date kicker when no date is given', () => {
    render(
      <Page site={site} indexHref="index.html">
        <p>Page body</p>
      </Page>,
    );
    expect(screen.queryByText('Nov 30, 2026')).toBeNull();
  });
});
