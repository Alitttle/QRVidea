import sveltePreprocess from 'svelte-preprocess';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default {
  preprocess: sveltePreprocess({
    scss: {
      prependData: `@import "${path.resolve(__dirname, './src/common/styles/mixins.scss').replace(/\\/g, '/')}";`
    },
  }),
  onwarn(warning, handler) {
    if (warning.code && warning.code.startsWith('a11y-')) return
    handler(warning)
  },
}
