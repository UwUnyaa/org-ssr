import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'dist-ssr'] },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      prettier,
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      semi: ['error', 'always'],
      indent: ['error', 2],
      'max-len': [
        'error',
        80,
        { ignoreStrings: true, ignoreTemplateLiterals: true },
      ],
      'brace-style': ['error', '1tbs'],
      curly: ['error', 'all'],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'FunctionDeclaration',
          message:
            'Avoid function declarations; use an arrow function in a const.',
        },
        {
          selector: ':not(MethodDefinition) > FunctionExpression',
          message: 'Avoid function expressions; use an arrow function.',
        },
      ],
    },
  },
);
