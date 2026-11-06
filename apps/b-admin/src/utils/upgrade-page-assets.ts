import type VueConstructor from 'vue';

const CUPLAYER_CDN = 'https://www.cuplayer.com';
const CUPLAYER_VUE_URL = `${CUPLAYER_CDN}/lib/vue.min.js`;

const loadedStyles = new Set<string>();
const loadedScripts = new Set<string>();

export function hasVueTemplateCompiler(vue?: VueConstructor): boolean {
  return typeof vue?.compile === 'function';
}

/** UMD bundles read `window.Vue` at script load time; expose bundled Vue first. */
export function ensureGlobalVue(vue: VueConstructor): VueConstructor {
  const w = window as Window & { Vue?: VueConstructor };
  if (!w.Vue) {
    w.Vue = vue;
  }
  return w.Vue;
}

/**
 * Resource-package UMD expects full `window.Vue` (see cuplayer.com/price/).
 * Bundled vue@2.7 is runtime-only; load official full build when needed.
 */
export async function ensureFullGlobalVue(
  fallback?: VueConstructor
): Promise<VueConstructor> {
  const w = window as Window & { Vue?: VueConstructor };
  if (w.Vue && hasVueTemplateCompiler(w.Vue)) {
    return w.Vue;
  }

  await loadScript(CUPLAYER_VUE_URL);

  if (w.Vue && hasVueTemplateCompiler(w.Vue)) {
    return w.Vue;
  }

  if (fallback) {
    w.Vue = fallback;
  }

  if (!w.Vue) {
    throw new Error('Vue global load failed');
  }

  return w.Vue;
}

export function resolveResourcePackagesPlugin(): {
  install: (vue: VueConstructor) => void;
} | null {
  const raw = (
    window as Window & {
      PlvCuplayerResourcePackages?: {
        install?: (vue: VueConstructor) => void;
        default?: { install?: (vue: VueConstructor) => void };
      };
    }
  ).PlvCuplayerResourcePackages;
  if (!raw) {
    return null;
  }
  if (typeof raw.install === 'function') {
    return raw as { install: (vue: VueConstructor) => void };
  }
  if (raw.default && typeof raw.default.install === 'function') {
    return raw.default as { install: (vue: VueConstructor) => void };
  }
  return null;
}

export function loadStylesheet(href: string): Promise<void> {
  if (loadedStyles.has(href)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => {
      loadedStyles.add(href);
      resolve();
    };
    link.onerror = () =>
      reject(new Error(`Failed to load stylesheet: ${href}`));
    document.head.appendChild(link);
  });
}

export function loadScript(src: string): Promise<void> {
  if (loadedScripts.has(src)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => {
      loadedScripts.add(src);
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.body.appendChild(script);
  });
}

export function getCuplayerPaymentAssetBase(): string {
  return (
    (typeof window !== 'undefined' &&
      (window as Window & { __cuplayerPaymentAssetBase__?: string })
        .__cuplayerPaymentAssetBase__) ||
    'https://websdk.videocc.net/polyv-cuplayer-product-payment/latest'
  );
}

export function getResourcePackageAssetUrls() {
  const base = getCuplayerPaymentAssetBase();
  return {
    css: `${base}/PlvCuplayerResourcePackages/PlvCuplayerResourcePackages.css`,
    js: `${base}/PlvCuplayerResourcePackages/PlvCuplayerResourcePackages.umd.js`
  };
}

export async function loadWebuiPopoverAssets(): Promise<void> {
  await loadStylesheet(`${CUPLAYER_CDN}/css/jquery.webui-popover.css`);
  await loadScript(`${CUPLAYER_CDN}/js/jquery.min.js`);
  await loadScript(`${CUPLAYER_CDN}/js/jquery.webui-popover.min.js`);
}

export function initUpgradePopovers(root: ParentNode = document): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const $ = (window.jQuery || window.$) as any;
  if (!$?.fn?.webuiPopover) {
    return;
  }
  const $targets = $(root).find('.btnshover');
  if (!$targets.length) {
    return;
  }
  $targets.webuiPopover({
    width: '350',
    height: 'auto',
    closeable: false,
    padding: true,
    type: 'html',
    delay: 100,
    trigger: 'hover'
  });
}

export function destroyUpgradePopovers(root: ParentNode = document): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const $ = (window.jQuery || window.$) as any;
  if (!$?.fn?.webuiPopover) {
    return;
  }
  $(root).find('.btnshover').webuiPopover('destroy');
}
