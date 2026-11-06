import SparkMD5 from 'spark-md5';
// @file 工具方法
import { DatePicker } from '@polyv/polyv-ui';
import { changeProtocol } from '@utils/net';
import { local } from '@just4/storage';
import { isObject } from 'lodash';
import { concat } from '@just4/querystring';

export const formatDate = DatePicker.formatDate;
export const parseDate = DatePicker.parseDate;

export const filterImageUrl = (url) => {
  if (/^\/assets/.test(url)) {
    return `//${import.meta.env.VUE_APP_HOST_PLV_LIVE}${url}`;
  }
  return url;
};

/**
 * 数组转boolean（且判断）
 * 含有一个false或数组为空则返回false
 */
export function arrayToBool(array) {
  if (Array.isArray(array)) {
    if (array.length === 0) {
      return false;
    }
    return !array.map((item) => !!item).includes(false);
  }
  return !!array;
}

/**
 * 数组转boolean（或判断）
 * 含有一个true则返回true，其他都返回false
 */
export function arrayToBoolOr(array) {
  if (Array.isArray(array)) {
    return array.map((item) => !!item).includes(true);
  }
  return !!array;
}

/**
 * 根据metched获取路由的meta
 * @param {array} matched
 */
export function getMetaByMatched(matched = []) {
  let meta = {};
  matched.forEach((route) => {
    meta = Object.assign(meta, route.meta);
  });
  return meta;
}

/**
 * 校验密码同时包含数字和英文，长度为6-16位
 * @param {String} str 待校验字符串
 * @param {String} type 判断是修改频道密码、角色密码还是账号密码
 * @returns {Boolean} 返回true/false
 */
export function checkPasswd(str, passwdType) {
  if (!str) return false;
  // 检查是否包含<>
  const angleBracketLeft = str.includes('<');
  const angleBracketRight = str.includes('>');
  return passwdType
    ? /^(?=.*[0-9])(?=.*[a-zA-Z])[A-Za-z0-9`~!@#$%&^*()_+-=?:|{}'",./\\;[\]]{8,16}$/.test(
        str
      )
    : /[a-zA-Z]/.test(str) &&
        /\d/.test(str) &&
        /^[A-Za-z0-9`~!@#$%^*()_+-=?:|{}'",./\\;[\]]+$/.test(str) &&
        !(angleBracketRight || angleBracketLeft) &&
        str.length >= 6 &&
        str.length <= 16;
}

export function checkUrl(str) {
  if (!str) return false;
  return /^((ht|f)tp[s]?:\/\/){1}([0-9A-Za-z-.@:%_+~#=]+)+(\/(.)*)?(\?(.)*)?/.test(
    str
  );
}

/**
 * 检查是否为保利威邮箱
 * @param {string} email 邮箱地址
 * @returns {boolean} 是否为保利威邮箱
 */
export function checkPolyvEmail(email) {
  if (!email) return false;
  // 正则表达式检查邮箱格式
  const emailRegex =
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@polyv\.net$/i;
  return emailRegex.test(email);
}

/**
 * 检验https协议
 * @param {*} url
 * @returns {boolean}
 */
export const checkHTTPS = (url) => {
  const urlRex = /(https:\/\/)((\w|=|\?|\.|\/|&|-)+)/g;
  return urlRex.test(url);
};

/**
 * 检查菜单栏数量是否已达到上限
 * @param {array} menuList 菜单栏类别 [{ menuType }]
 */
export function checkMenuNumber(menuList = []) {
  let fixedNumber = 0;
  menuList.forEach((item) => {
    if (['quiz', 'tuwen', 'qa', 'chat'].includes(item.menuType)) {
      fixedNumber += 1;
    }
  });

  return menuList.length - fixedNumber < 6;
}

// 根据图片地址下载图片
export function downloadImage(imgsrc, name) {
  const image = new Image();
  // 解决跨域 Canvas 污染问题
  image.setAttribute('crossOrigin', 'anonymous');
  const handleOnload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, image.width, image.height);
    // 得到图片的base64编码数据
    const url = canvas.toDataURL('image/png');
    // 生成一个a元素
    const a = document.createElement('a');
    // 创建一个单击事件
    const event = new MouseEvent('click');
    // 设置图片名称
    a.download = name || 'photo';
    // 将生成的URL设置为a.href属性
    a.href = url;
    // 触发a的单击事件
    a.dispatchEvent(event);
  };

  image.onload = handleOnload;
  image.src = imgsrc;

  if (image.complete) {
    handleOnload();
  }
}

/**
 * 构建formData对象
 * @param {object} data 数据
 */
export const buildFormData = (data = {}) => {
  const form = new FormData();
  for (const key in data) {
    form.append(key, data[key]);
  }
  return form;
};

/**
 * 获取localStorage
 * @param {string} key 缓存key
 */
export const getLocalStorage = (key) => {
  let value;
  try {
    value = localStorage.getItem(key);
  } catch {}
  return value;
};

/**
 * 设置localStorage
 * @param {string} key 缓存key
 * @param {string} value 缓存值
 */
export const setLocalStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

/**
 * 将 url 修改成当前访问协议或补全协议头
 * @param {string} url 地址
 */
export const fitProtocol = (url) => {
  const matchRs = /^(http(s?)):/.exec(location.href);
  const protocol = matchRs && matchRs[1];

  return changeProtocol(url, protocol);
};
/**
 * 节流
 */
export function throttle(fn, delay, tips) {
  let lastTime;
  delay = delay || 200;
  return function () {
    const args = arguments;
    // 记录当前函数触发的时间
    const nowTime = Date.now();
    if (lastTime && nowTime - lastTime < delay) {
      this.$toast.error(tips);
    } else {
      lastTime = nowTime;
      fn.apply(this, args);
    }
  };
}

export const loadStyle = (src, attrs) => {
  return new Promise((resolve) => {
    const img = new Image();
    const onload = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.type = 'text/css';
      link.href = src;
      if (attrs) {
        Object.keys(attrs).forEach((key) => {
          link.setAttribute(key, attrs[key]);
        });
      }
      document.head.appendChild(link);
      // 样式表生效需要一些时间，延时解决 promise
      setTimeout(resolve, 150);
    };
    img.onload = onload;
    img.onerror = onload;
    img.src = src;
  });
};

/**
 * md5简单计算
 * @param {String} text 需要md5的文本
 * @param {Boolean} raw true 获取原始字符串， false 获取十六进制字符串
 * @return {String} 结果
 */
export function md5(text, raw = false) {
  return SparkMD5.hash(text, raw);
}

/**
 * 检查指定值是否为空数据。以下情况会判断为空数据：
 *   null 或者 undefined；
 *   数组结构，但长度为 0；
 *   空字符串或仅包含空白字符的字符串；
 *   没有 own property 的纯对象。
 * @author luoliquan
 * @param {Any} value 指定值。
 * @return {boolean} 指定值是否为空数据。
 * @example
 * isEmptyData(null); // true
 * isEmptyData([]); // true
 * isEmptyData(''); // true
 * isEmptyData({}); // true
 * isEmptyData({ a: 1 }); // false
 * isEmptyData([1]); // false
 */
export function isEmptyData(value) {
  if (value == null) {
    return true;
  }
  if (typeof value === 'string') {
    return value.trim() === '';
  } else if (Array.isArray(value)) {
    return !value.length;
  } else if (Object.prototype.toString.call(value) === '[object Object]') {
    for (const key in value) {
      if (Object.hasOwnProperty.call(value, key)) {
        return false;
      }
    }
    return true;
  }
  return false;
}

/** 秒数转换为时分秒 */
export function formatSeconds(seconds) {
  if (!seconds) return '00:00:00';

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  const hoursStr = hours < 10 ? `0${hours}` : hours.toString();
  const minutesStr = minutes < 10 ? `0${minutes}` : minutes.toString();
  const secondsStr =
    remainingSeconds < 10
      ? `0${remainingSeconds}`
      : remainingSeconds.toString();

  return `${hoursStr}:${minutesStr}:${secondsStr}`;
}

/**
 * 检测localStorage记录的时间是否超过某个值，若是则更新localStorage
 */
export function checkStorageTimeSatisfy(key, time) {
  const currentTime = Date.now();
  const cacheStorageTime = local.get(key);

  if (!cacheStorageTime) {
    local.set(key, currentTime);
    return true;
  }

  if (currentTime - cacheStorageTime > time) {
    local.set(key, currentTime);
    return true;
  }

  return false;
}

/**
 * 限制数值最小值、最大值
 * @param {*} num 数值
 * @param {*} min 最小值
 * @param {*} max 最大值
 */
export function limitNum(num, min, max) {
  let _num = num;
  if (typeof min !== 'undefined' && _num < min) {
    _num = min;
  }

  if (typeof max !== 'undefined' && _num > max) {
    _num = max;
  }

  return _num;
}

/**
 * 对url替换或添加参数
 */
export function updateUrlParameter(url, paramName, paramValue) {
  // 创建一个临时的 <a> 元素来解析 URL
  const a = document.createElement('a');
  let isProtocolRelative = false;
  let isRelativePath = false;

  if (!/^https?:\/\//i.test(url)) {
    if (url.startsWith('//')) {
      a.href = window.location.protocol + url;
      isProtocolRelative = true;
    } else {
      isRelativePath = true;
      a.href = url;
    }
  } else {
    a.href = url;
  }

  const params = new URLSearchParams(a.search);

  params.set(paramName, paramValue);

  a.search = params.toString();

  let finalUrl;

  if (isProtocolRelative) {
    finalUrl = a.href.replace(/^https?:/, '');
  } else if (isRelativePath) {
    const relativePath =
      a.pathname + (a.search ? '?' + a.search : '') + (a.hash ? a.hash : '');
    finalUrl = relativePath;
  } else {
    finalUrl = a.href;
  }

  return finalUrl;
}

/**
 * 获取两数间随机数
 * @param {Number} min 最小数
 * @param {Number} max 最大数
 */
export function getRandom(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export const mergeObject = (target, source) => {
  // 创建一个新对象，避免直接修改 target
  const output = { ...target };
  for (const key in source) {
    // 使用 hasOwnProperty 确保只处理 source 自身的属性
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      if (isObject(source[key]) && key in output && isObject(output[key])) {
        // 如果 source[key] 和 output[key] 都是对象，则递归合并
        output[key] = mergeObject(output[key], source[key]);
      } else {
        // 否则，直接赋值
        output[key] = source[key];
      }
    }
  }
  return output;
};

/**
 * 轮询
 */
export function plvInterval(fn, intervalTime, options) {
  const { maxCount = Infinity, immediate = false } = options || {};

  let timer;
  let intervalCount = 0;

  const innerInterval = () => {
    const __intervalTime =
      typeof intervalTime === 'function' ? intervalTime() : intervalTime;

    timer = window.setTimeout(() => {
      fn();
      intervalCount++;

      if (intervalCount < maxCount) {
        innerInterval();
      } else {
        window.clearTimeout(timer);
      }
    }, __intervalTime);
  };

  if (immediate) {
    fn();
  }
  innerInterval();

  return {
    clear: () => {
      // 处理 intervalTime 过少的情况，比如 100ms
      window.setTimeout(() => {
        window.clearTimeout(timer);
      }, 0);
    }
  };
}

export function appendToOssProcess(url, additionalParams) {
  const ossProcessRegex = /(x-oss-process=)([^&]*)/;
  const match = url.match(ossProcessRegex);

  if (match) {
    const existingParams = match[2];
    const newParams = `${existingParams},${additionalParams}`;
    return url.replace(ossProcessRegex, `$1${newParams}`);
  } else {
    return concat(url, {
      'x-oss-process': additionalParams
    });
  }
}

/**
 * 递归查找路由，支持嵌套、相对路径和动态参数
 * @param {Array} routes 路由数组
 * @param {String} targetPath 目标绝对路径（如 /platform/product-management/product-library/edit/123）
 * @param {String} parentPath 父级路径，递归用
 * @returns {Object|null} 匹配到的路由对象
 */
export function findRouteByFullPath(routes, targetPath, parentPath = '') {
  for (const route of routes) {
    // 拼接当前路由的完整路径
    let fullPath = '';
    if (route.path === '/') {
      fullPath = parentPath || '/';
    } else if (route.path.startsWith('/')) {
      fullPath = route.path;
    } else {
      if (parentPath.endsWith('/')) {
        fullPath = parentPath + route.path;
      } else if (parentPath === '') {
        fullPath = '/' + route.path;
      } else {
        fullPath = parentPath + '/' + route.path;
      }
    }
    fullPath = fullPath.replace(/\/+/g, '/');

    // 动态参数转正则
    const pathRegStr = fullPath.replace(/:[^/]+/g, '[^/]+');
    const pathReg = new RegExp('^' + pathRegStr + '$');

    // 匹配
    if (pathReg.test(targetPath)) {
      return route;
    }

    // 递归 children
    if (route.children && route.children.length > 0) {
      const found = findRouteByFullPath(route.children, targetPath, fullPath);
      if (found) return found;
    }
  }
  return null;
}
