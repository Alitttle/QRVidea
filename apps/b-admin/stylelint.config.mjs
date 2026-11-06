/** @type {import('stylelint').Config} */
export default {
  extends: [
    'stylelint-config-recommended',
    'stylelint-config-standard-scss',
    'stylelint-config-standard-vue/scss',
    'stylelint-config-standard-vue'
  ],
  rules: {
    'import-notation': 'string',
    'selector-class-pattern': [
      // 允许短横线（kebab-case）和双下划线（BEM）
      '[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9-]+(?:--[a-z0-9-]+)*)?$',
      {
        message: '类名需为 kebab-case 或 BEM 格式（如 .block__element）'
      }
    ],
    'no-invalid-position-declaration': null
  }
};
