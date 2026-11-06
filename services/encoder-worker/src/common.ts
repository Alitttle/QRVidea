import { createHash } from 'crypto';

/**
 * 判断是否为对象
 * @param {Object} obj
 */
export function isObject(obj: any){
  return obj !== null && obj instanceof Object;
}

/**
 * 是否为数字类型
 * @param num 判断对象
 * @returns {boolean}
 */
export function isNumber(num: any) {
  return num !== null && !isNaN(Number(num));
}

/**
 * 将指定json字符串转为对象
 * @param content 需要转换的字符串
 * @returns 
 */
export function parseJson(content: any) {
  try {
    return JSON.parse(content);
  } catch (error) {
    return null;
  }
}

/**
 * 1、把data里的数据按字典序排列
   2、按照key+value进行拼接,在首尾分别加上appSecret
   3、MD5加密,默认大写,当type=lower时,为小写
 * @param appSecret 加密的前后缀
 * @param data 加密数据
 * @param type 是否大写
 * @returns 
 */
export function createApiSign(appSecret: string, data = {}, type = 'upper') {
  const md5 = createHash('md5');
  md5.update(`${appSecret}${sortKeyAndValues(data)}${appSecret}`, 'utf8');
  const sign = md5.digest('hex');
  return type === 'lower' ? sign : sign.toLocaleUpperCase();
}

/**
 * 把data里的数据按字典序排列
 * @param data 操作的数据
 * @returns 
 */
function  sortKeyAndValues(data: { [key: string]: any }) {
  let content = '';
  const temp = Object.keys(data).sort();
  temp.forEach((item) => {
    if (item === 'sign') {
      return;
    }
    const v = data[item];
    content += item + (isObject(v) ? JSON.stringify(v) : v);
  });
  return content;
}

export function delay(time: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, time));
}
