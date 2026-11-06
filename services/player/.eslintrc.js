module.exports = {
	root: true,
	extends: [
		'eslint:recommended',
		'plugin:@typescript-eslint/recommended',
		'prettier',
    'plugin:svelte/recommended',
	],
  parser: '@typescript-eslint/parser',
	plugins: ['@typescript-eslint'],
	parserOptions: {
		sourceType: 'module',
		ecmaVersion: 2020,
    extraFileExtensions: ['.svelte']
	},
	env: {
		browser: true,
		node: true
	},
	rules: {
		'@typescript-eslint/no-explicit-any': 'off'
	},
  overrides: [
		{
			files: ['*.svelte'],
			parser: 'svelte-eslint-parser',
			parserOptions: {
				parser: '@typescript-eslint/parser'
			}
		}
	]
}