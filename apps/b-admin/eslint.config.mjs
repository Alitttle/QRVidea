import { defineConfig, globalIgnores } from 'eslint/config';
import sonarjs from 'eslint-plugin-sonarjs';
import pluginVue from 'eslint-plugin-vue';

import globals from 'globals';
import vueParser from 'vue-eslint-parser';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';

export default defineConfig(
  [
    js.configs.recommended,
    tseslint.configs.recommended,
    ...pluginVue.configs['flat/vue2-recommended'],

    globalIgnores(['dist/*', 'test/**']),
    {
      plugins: {
        sonarjs
      },

      languageOptions: {
        globals: {
          ...globals.node,
          ...globals.browser,
          EXTERNAL_LIBRARY_PATH: false
        },

        parser: vueParser,
        parserOptions: {
          parser: tseslint.parser
        }
      },

      rules: {
        // tseslint
        '@typescript-eslint/no-unused-vars': 'off',
        '@typescript-eslint/no-explicit-any': 'warn',
        // js
        'sonarjs/no-duplicate-string': 'off',
        'sonarjs/no-nested-template-literals': 'off',
        'sonarjs/cognitive-complexity': ['error', 32],
        'sonarjs/prefer-single-boolean-return': 'off',
        'array-callback-return': 'off',
        'no-console': 'warn',
        'no-debugger': 'warn',
        semi: ['error', 'always'],

        indent: [
          'error',
          2,
          {
            SwitchCase: 1
          }
        ],

        'brace-style': [
          'error',
          '1tbs',
          {
            allowSingleLine: true
          }
        ],

        quotes: ['error', 'single'],

        'quote-props': [
          'error',
          'as-needed',
          {
            numbers: true
          }
        ],

        'new-cap': 'error',
        camelcase: 'off',

        'no-use-before-define': [
          'error',
          {
            functions: false,
            classes: false,
            variables: true
          }
        ],

        'no-unused-vars': [
          'off',
          {
            vars: 'all',
            args: 'after-used'
          }
        ],

        'semi-spacing': 'error',
        'array-bracket-spacing': ['error', 'never'],
        'block-spacing': ['error', 'always'],
        'computed-property-spacing': 'error',
        'comma-spacing': 'error',
        'func-call-spacing': 'error',
        'key-spacing': 'error',
        'keyword-spacing': 'error',
        'no-trailing-spaces': 'error',
        'no-whitespace-before-property': 'error',
        'space-before-blocks': 'error',

        'space-before-function-paren': [
          'error',
          {
            anonymous: 'never',
            named: 'never',
            asyncArrow: 'always'
          }
        ],

        'space-in-parens': 'error',
        'space-infix-ops': 'error',
        'space-unary-ops': 'error',

        'spaced-comment': [
          'error',
          'always',
          {
            block: {
              markers: ['!'],
              balanced: true
            }
          }
        ],

        'object-curly-spacing': ['error', 'always'],

        'object-property-newline': [
          'error',
          {
            allowAllPropertiesOnSameLine: true
          }
        ],

        'operator-linebreak': ['error', 'after'],
        'eol-last': ['error', 'always'],
        'padded-blocks': 0,
        'comma-dangle': ['error', 'only-multiline'],
        'comma-style': 'error',
        'no-extra-bind': 'error',
        'no-extra-label': 'error',
        'no-floating-decimal': 'error',
        'no-implied-eval': 'error',
        'no-iterator': 'error',
        'no-loop-func': 'error',
        'no-multi-spaces': 'error',
        'no-proto': 'error',
        'no-script-url': 'error',
        'no-throw-literal': 'error',
        'no-useless-call': 'error',
        'no-with': 'error',
        'no-constant-condition': 'warn',

        'no-empty': [
          'warn',
          {
            allowEmptyCatch: true
          }
        ],

        'no-lonely-if': 0,
        curly: ['error', 'multi-line'],
        'wrap-iife': ['error', 'inside'],
        'no-var': 'error',
        'prefer-const': 'warn',
        'no-duplicate-imports': 'error',
        'prefer-promise-reject-errors': 'error',
        'template-curly-spacing': ['error', 'never'],
        'no-template-curly-in-string': 0,
        'arrow-spacing': 'error',
        'no-confusing-arrow': 'error',
        'import/order': 0,
        'unicorn/prefer-includes': 0,
        'vue/html-indent': ['error', 2],

        'vue/html-self-closing': [
          'error',
          {
            html: {
              void: 'always',
              normal: 'never',
              component: 'always'
            }
          }
        ],

        'vue/no-v-html': 0,

        'vue/max-attributes-per-line': [
          'error',
          {
            singleline: 3,
            multiline: 1
          }
        ],

        'vue/singleline-html-element-content-newline': 0,
        'vue/space-infix-ops': 'error',
        'vue/multi-word-component-names': 0,
        'vue/no-reserved-component-names': 0,
        'vue/no-unused-vars': 'warn'
      }
    }
  ],
  eslintPluginPrettierRecommended
);
