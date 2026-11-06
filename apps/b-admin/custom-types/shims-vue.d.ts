declare module '*.vue' {
  import Vue from 'vue';
  export default Vue;
}

interface PromptOptions {
  title?: string;
  label?: string;
  'label-width'?: string;
  placeholder?: string;
  defaultValue?: string;
  inputOptions?: Record<string, unknown>;
  inputValidator?: (value: string) => boolean | string;
  [key: string]: unknown;
}

interface ImportMetaEnv {
  API_HOST: string;
  APP_GIT_INFO_NAME: string;
  APP_BUILD_DATE: string;
  IS_DEV: boolean;
  MODE: string;
  CLI_VER: string;
  VITE_PLAYER_DOMAIN: string;
  VITE_PLAYER_WATCH_DOMAIN: string;
  WEB_DOMAIN: string;
  WATCH_DOMAIN: string;
}
interface ImportMeta {
  readonly env: Readonly<ImportMetaEnv>;
}

declare module 'vue/types/vue' {
  interface Vue {
    $t: (key: string, params?: Record<string, string | number>) => string;
    $prompt: (options: PromptOptions) => Promise<string>;
    $toast: {
      success: (message: string, duration?: number) => void;
      warning: (message: string, duration?: number) => void;
      error: (message: string, duration?: number) => void;
      info: (message: string, duration?: number) => void;
    };
  }
}

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $prompt: (options: PromptOptions) => Promise<string>;
    $t: (key: string, params?: Record<string, string | number>) => string;
    $toast: {
      success: (message: string, duration?: number) => void;
      warning: (message: string, duration?: number) => void;
      error: (message: string, duration?: number) => void;
      info: (message: string, duration?: number) => void;
    };
  }

  // 为 Vue 2.7 的 setup script 模板添加类型支持
  interface SetupContext {
    $t?: (key: string, params?: Record<string, string | number>) => string;
  }
}

// 全局类型声明，用于模板中的 $t
declare global {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Window {
    // 用于全局访问
  }
}

// 使此文件成为模块，以便可以使用 declare global
export {};
