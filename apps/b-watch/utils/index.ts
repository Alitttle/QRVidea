/**
 * 将字符串中的换行符转换为 <br/>
 * @param str 字符串
 * @returns 转换后的字符串
 */
export function convertNewlinesToBr(str: string) {
  return str.replace(/\n/g, "<br/>");
}

export function getImageSize(src: string) {
  const img = new Image();
  return new Promise<{ width: number; height: number }>((resolve) => {
    img.onload = () => {
      resolve({
        width: img.width,
        height: img.height,
      });
    };

    img.src = src;
  });
}

/**
 * 生成 UUID
 * @returns 生成的 UUID
 */
export function generateUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
