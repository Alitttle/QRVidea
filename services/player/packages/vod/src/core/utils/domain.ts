import type { CnameData } from "@/types/video";
import { changeProtocol } from "@polyv/utils/es/net";

/**
 * 当前是否是 cname 域名
 */
export function isCname(target: string) {
  // 这个域名给 ben 单独测试用，所以当作是 cname
  if (target.includes('watch.kingswayvideo.com')) {
    return true;
  }

  return !/\.kingswayvideo\.com$/.test(target);
}

export function getWatchDomain(options: {
  cname?: Pick<CnameData, 'list'>
  cnameList?: string[]
} = {}) {
  let domain = import.meta.env.VITE_WATCH_DOMAIN as string;

  // 处理 cname
  if (options.cnameList?.length) {
    domain = options.cnameList[0];
  } else if (options.cname?.list) {
    const cnames = options.cname.list.filter(item => ['active'].includes(item.status));
    const index = cnames.findIndex(item => {
      return item.cname === location.hostname;
    });
    // 如果存在一个与当前地址匹配的域名，则使用该域名，否则使用第一个 cname
    if (index !== -1) {
      domain = cnames[index].cname;
    } else if (cnames.length) {
      domain = cnames[0].cname;
    }
  }

  return changeProtocol(domain, 'https');
}
