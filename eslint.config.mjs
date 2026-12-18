// @ts-check
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import nodePlugin from 'eslint-plugin-n';
import perfectionist from 'eslint-plugin-perfectionist';
import promisePlugin from 'eslint-plugin-promise';
import regexpPlugin from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

const NATURAL_ASC_OPTIONS = { order: 'asc', type: 'natural' };
const NATURAL_ASC = ['error', NATURAL_ASC_OPTIONS];

export default defineConfig(
  {
    ignores: ['.bats/**', 'eslint.config.mjs'],
  },

  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  // Core configuration for all TypeScript files. Everything here runs on Node: the pi extension,
  // its unit tests, and the e2e driver.
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      n: nodePlugin,
      perfectionist,
      promise: promisePlugin,
      regexp: regexpPlugin,
      sonarjs,
      unicorn,
    },
    rules: {
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
        },
      ],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          selector: 'enumMember',
          format: ['PascalCase', 'UPPER_CASE'],
        },
        {
          selector: 'property',
          format: null,
        },
        {
          selector: 'objectLiteralProperty',
          format: null,
        },
      ],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'inline-type-imports',
        },
      ],

      ...unicorn.configs.recommended.rules,
      'unicorn/name-replacements': [
        'error',
        {
          allowList: {
            args: true,
            ctx: true,
            dir: true,
            env: true,
            err: true,
            fn: true,
            params: true,
          },
        },
      ],
      'unicorn/filename-case': [
        'error',
        {
          case: 'kebabCase',
        },
      ],

      ...sonarjs.configs.recommended.rules,

      'perfectionist/sort-imports': [
        'error',
        {
          ...NATURAL_ASC_OPTIONS,
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling', 'index'], 'type', 'unknown'],
          newlinesBetween: 0,
        },
      ],
      'perfectionist/sort-named-imports': NATURAL_ASC,
      'perfectionist/sort-exports': NATURAL_ASC,
      'perfectionist/sort-interfaces': NATURAL_ASC,
      'perfectionist/sort-object-types': NATURAL_ASC,
      'perfectionist/sort-objects': ['error', { ...NATURAL_ASC_OPTIONS, partitionByComment: true }],
      'perfectionist/sort-enums': NATURAL_ASC,

      ...promisePlugin.configs.recommended.rules,

      ...regexpPlugin.configs.recommended.rules,

      ...nodePlugin.configs['flat/recommended-module'].rules,
      'n/no-missing-import': 'off', // TypeScript resolves imports, including the .ts extensions
      'n/require-child-process-timeout': 'error', // A hung child process fails the run instead of blocking it

      'no-console': 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always'],
      curly: ['error', 'all'],
    },
  },

  // The pi extension: the package has no runtime dependencies, so pi packages are imported only as
  // types, which Node's type stripping erases.
  {
    files: ['plugins/commit-message-writer/pi/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              allowTypeImports: true,
              group: ['@earendil-works/*'],
              message: 'The pi package has no runtime dependencies; import pi packages only as types.',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['plugin-tests/**/*.ts'],
    rules: {
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafeCalls: [{ from: 'package', name: ['test', 'describe', 'it', 'suite'], package: 'node:test' }],
        },
      ],
      '@typescript-eslint/no-non-null-assertion': 'off',
      'n/no-unpublished-import': 'off', // Tests and fixtures import devDependencies
      'sonarjs/no-duplicate-string': 'off',
      'unicorn/import-style': 'off',
    },
  },
);
