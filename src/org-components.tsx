import type { ReactNode } from 'react';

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
};
