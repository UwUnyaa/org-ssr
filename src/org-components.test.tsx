import { render, screen } from '@testing-library/react';
import { components } from './org-components.tsx';

describe('org component map', () => {
  it('renders h1 with the org-h1 class', () => {
    render(<components.h1>Hello</components.h1>);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveClass('org-h1');
    expect(heading).toHaveTextContent('Hello');
  });
});
