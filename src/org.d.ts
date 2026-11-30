declare module '*.org' {
  import type { ComponentType, ReactNode } from 'react';

  const Page: ComponentType<{
    components?: Record<string, ComponentType<{ children?: ReactNode }>>;
  }>;
  export default Page;
}
