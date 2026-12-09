import { render, screen } from '@testing-library/react';
import { components } from './org-components.tsx';

describe('org component map', () => {
  it('renders h1 with the org-h1 class', () => {
    render(<components.h1>Hello</components.h1>);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveClass('org-h1');
    expect(heading).toHaveTextContent('Hello');
  });

  it('passes the heading id through, so orga anchors resolve', () => {
    render(<components.h1 id="inline-text">Inline text</components.h1>);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveAttribute('id', 'inline-text');
  });

  describe('code', () => {
    it('renders inline code (no language) unhighlighted', () => {
      const { container } = render(<components.code>code</components.code>);
      const code = container.querySelector('code');
      expect(code).not.toHaveClass('hljs');
      expect(code).toHaveTextContent('code');
    });

    it('highlights a known-language source block server side', () => {
      const { container } = render(
        <components.code className="language-js">const x = 2;</components.code>,
      );
      const code = container.querySelector('code');
      expect(code).toHaveClass('hljs', 'language-js');
      expect(container.querySelector('.hljs-keyword')).toHaveTextContent(
        'const',
      );
      expect(container.querySelector('.hljs-number')).toHaveTextContent('2');
    });

    it('keeps the text of a known-language block intact (escaped)', () => {
      const { container } = render(
        <components.code className="language-js">
          a &lt; b &amp;&amp; c
        </components.code>,
      );
      expect(container.querySelector('code')).toHaveTextContent('a < b && c');
    });

    it('styles an unknown-language block without emitting token spans', () => {
      const { container } = render(
        <components.code className="language-frobnicate">
          x = 1
        </components.code>,
      );
      const code = container.querySelector('code');
      expect(code).toHaveClass('hljs', 'language-frobnicate');
      expect(code).toHaveTextContent('x = 1');
      expect(container.querySelector('span')).toBeNull();
    });
  });

  describe('li (task items)', () => {
    it('labels a task item so the checkbox has an accessible name', () => {
      render(
        <components.li>
          <input type="checkbox" disabled />
          Unchecked task
        </components.li>,
      );
      // The implicit <label> gives the checkbox the item's text as its name.
      const box = screen.getByRole('checkbox', { name: 'Unchecked task' });
      expect(box).toBeDisabled();
    });

    it('wraps the whole item (input + text) in one label', () => {
      const { container } = render(
        <components.li>
          <input type="checkbox" disabled />A task with <code>inline code</code>
        </components.li>,
      );
      const label = container.querySelector('li > label');
      expect(label).not.toBeNull();
      expect(label?.querySelector('input')).not.toBeNull();
      expect(label).toHaveTextContent('A task with');
    });

    it('leaves a plain list item unlabelled', () => {
      const { container } = render(<components.li>Apple</components.li>);
      expect(container.querySelector('label')).toBeNull();
      expect(container.querySelector('li')).toHaveTextContent('Apple');
    });
  });
});
