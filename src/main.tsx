import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Page from '../README.org';
import { components } from './org-components.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page components={components} />
  </StrictMode>,
);
