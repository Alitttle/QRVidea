// 类型
export type ApiResult<T> = {
  data?: T;
  status: 'success' | 'fail';
  message: string;
  statusCode: number;
  success: boolean;
};
