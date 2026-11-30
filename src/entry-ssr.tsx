import { renderToString } from 'react-dom/server';
import Page from '../README.org';
import { components } from './org-components.tsx';

export const html = renderToString(<Page components={components} />);
