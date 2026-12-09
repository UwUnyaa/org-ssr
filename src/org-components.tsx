import { isValidElement } from 'react';
import type { ReactNode } from 'react';
import hljs from 'highlight.js';

/**
 * Render-time component map shared by the dev entry (main.tsx) and the SSR
 * entry (entry-ssr.tsx), so org content renders with the same components.
 * Components are defined inline (orga's standard pattern) to keep this file
 * export-only, as required by react-refresh/only-export-components.
 */
export const components = {
  h1: ({ children, id }: { children?: ReactNode; id?: string }) => (
    <h1 id={id} className="org-h1">
      {children}
    </h1>
  ),
  // orga renders a source block as <pre><code class="language-<lang>"> with the
  // raw code in children. Highlight it at render time — server side only, since
  // this component never reaches the client bundle (which ships spa.ts) — and
  // emit static hljs markup. Inline code (~code~ / =verbatim=) has no className
  // and is left untouched. A block whose language highlight.js doesn't know is
  // still styled as a block (the hljs class), just without token colors.
  code: ({
    children,
    className,
  }: {
    children?: ReactNode;
    className?: string;
  }) => {
    // Inline code: no "language-*" class. Render as-is.
    if (typeof className !== 'string' || !className.startsWith('language-')) {
      return <code className={className}>{children}</code>;
    }
    const language = className.slice('language-'.length);
    // Source block. highlight.js needs a string of code and a known language.
    const known =
      language !== 'undefined' &&
      hljs.getLanguage(language) !== undefined &&
      typeof children === 'string';
    if (known) {
      const html = hljs.highlight(children, {
        language,
        ignoreIllegals: true,
      }).value;
      return (
        <code
          className={`hljs language-${language}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return <code className={`hljs ${className}`}>{children}</code>;
  },
  // orga renders a task item as <li><input type="checkbox" .../>text</li> — the
  // checkbox and its text are siblings with no label, so the input has no
  // accessible name. A task item is the <li> whose first child is that checkbox
  // input; wrap the item in a <label> so the checkbox is labelled (implicit
  // association). Plain list items — first child not a checkbox — render as-is.
  li: ({ children }: { children?: ReactNode }) => {
    const first = Array.isArray(children) ? children[0] : children;
    const isTaskItem =
      isValidElement<{ type?: string }>(first) &&
      first.type === 'input' &&
      first.props.type === 'checkbox';
    if (!isTaskItem) {
      return <li>{children}</li>;
    }
    return (
      <li>
        <label>{children}</label>
      </li>
    );
  },
};
