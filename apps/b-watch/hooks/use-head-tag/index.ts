import { type ResolvableLink } from '@unhead/vue';
import { useLocation } from '../use-location';
import type { HeadTagOptions, LinkData } from './types';
import { useMeta } from './use-meta';

export const useHeadTag = (options: HeadTagOptions = {}) => {
  const brandStore = useBrandStore();

  const { getCurrentUrl } = useLocation();

  const { getMetas } = useMeta(options);

  function getLinks(data: LinkData = {}) {
    const links: ResolvableLink[] = [];

    const icoUrl = data.icoUrl || brandStore.brandIco;

    if (icoUrl) {
      const path = icoUrl.split('?')[0].toLowerCase();
      const type = path.endsWith('.ico')
        ? 'image/x-icon'
        : path.endsWith('.svg')
          ? 'image/svg+xml'
          : path.endsWith('.jpg') || path.endsWith('.jpeg')
            ? 'image/jpeg'
            : 'image/png';
      links.push(
        {
          key: 'site-favicon',
          rel: 'icon',
          type,
          href: icoUrl,
        },
        {
          key: 'site-shortcut-icon',
          rel: 'shortcut icon',
          type,
          href: icoUrl,
        },
        {
          key: 'site-apple-touch-icon',
          rel: 'apple-touch-icon',
          href: icoUrl,
        },
      );
    }

    const { canonical = true } = data;
    if (canonical) {
      let canonicalHref = getCurrentUrl();
      if (typeof canonical === 'string') {
        canonicalHref = canonical;
      }
      links.push({
        rel: 'canonical',
        href: canonicalHref,
      });
    }

    return links;
  }

  return {
    getMetas,
    getLinks,
  };
};
