/** @type {import('lint-staged').Configuration} */
export default {
  '*.{js,jsx,ts,tsx,vue}': 'eslint --fix',
  '*.{json,html,md}': 'prettier --write --ignore-unknown',
  '*.{css,scss,less}': 'prettier --write --ignore-unknown'
};
