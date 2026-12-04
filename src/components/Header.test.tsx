import { render, screen } from '@testing-library/react';
import { Header } from './Header.tsx';
import type { Site } from '../site.ts';

/** A site whose two pages the header should list in its nav. */
const site: Site = {
  name: 'Test Site',
  entries: [],
  pages: [
    {
      slug: 'colophon',
      title: 'Colophon',
      description: '',
      kind: 'org',
      href: 'pages/colophon/index.html',
      Component: () => null,
    },
    {
      slug: 'dashboard',
      title: 'Dashboard',
      description: '',
      kind: 'react',
      href: 'pages/dashboard/index.html',
      Component: () => null,
    },
  ],
};

describe('Header', () => {
  it('lists the site pages by their names', () => {
    render(<Header site={site} indexHref="index.html" />);
    expect(screen.getByRole('link', { name: 'Colophon' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeTruthy();
  });

  it('links a page relative to the site index', () => {
    render(<Header site={site} indexHref="index.html" />);
    expect(screen.getByRole('link', { name: 'Colophon' })).toHaveAttribute(
      'href',
      'pages/colophon/index.html',
    );
  });

  it('links a page relative to a nested entry', () => {
    render(<Header site={site} indexHref="../index.html" />);
    expect(screen.getByRole('link', { name: 'Colophon' })).toHaveAttribute(
      'href',
      '../pages/colophon/index.html',
    );
  });

  it('links a page relative to another page (two levels deep)', () => {
    render(<Header site={site} indexHref="../../index.html" />);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '../../pages/dashboard/index.html',
    );
  });
});
