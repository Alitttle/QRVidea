/** @type {import("prettier").Config} */
module.exports = {
  printWidth: 80,
  singleQuote: true,
  tabWidth: 2,
  trailingComma: 'none',
  useTabs: false,
  htmlWhitespaceSensitivity: 'ignore',
  endOfLine: 'auto',
  plugins: ['@prettier/plugin-oxc']
};
