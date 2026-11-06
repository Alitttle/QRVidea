// import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import sveltePreprocess from 'svelte-preprocess'

export default {
  // Consult https://svelte.dev/docs#compile-time-svelte-preprocess
  // for more information about preprocessors
  preprocess: sveltePreprocess(),
  compilerOptions: {
    accessors: true,
  },
  onwarn(warning, handler) {
    if (warning.code && warning.code.startsWith('a11y-')) return
    handler(warning)
  },
}
