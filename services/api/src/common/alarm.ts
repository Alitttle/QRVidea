/**
 * 告警钩子（历史对接钉钉机器人）。
 * 已禁用外发；保留函数签名以免调用方报错。
 */
export function alarm(_options: {
  msg: string | [msg: string, ...args: unknown[]];
  tag?: string;
  isAtAll?: boolean;
}): void {
  return;
}
