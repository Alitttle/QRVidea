import sveltePreprocess from 'svelte-preprocess';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 只处理 video-list-extend 自己的文件，使用字符串形式（与 vod 一致）
const videoListExtendMixinsPath = path.resolve(__dirname, './src/common/styles/mixins.scss').replace(/\\/g, '/');

export default {
  preprocess: sveltePreprocess({
    scss: {
      prependData: `@import "${videoListExtendMixinsPath}";`
    },
  }),
  onwarn(warning, handler) {
    if (warning.code && warning.code.startsWith('a11y-')) return
    handler(warning)
  },
}
