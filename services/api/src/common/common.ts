import { ApiProperty } from '@nestjs/swagger';

export class PortResultType<T> {
  @ApiProperty({
    description:
      '请求状态, fail表示参数不正确或者其他错误, error表示服务端错误, success表示成功',
  })
  status: 'fail' | 'error' | 'success' | '404';
  @ApiProperty({
    description: '请求结果说明',
  })
  message: string;
  @ApiProperty({
    description:
      '请求结果状态码, 400表示参数不正确或者其他错误, 500表示服务端错误, 200表示成功',
  })
  statusCode: number;
  @ApiProperty({
    description: '返回的数据内容',
    required: false,
    type: Object,
  })
  data?: T;
  @ApiProperty({
    description: '请求是否成功',
  })
  success: boolean;

  @ApiProperty({
    description: '错误信息',
    required: false,
    type: Object,
    example: { code: 0, desc: '' },
  })
  error?: { code: number; desc: string } | null;
}

export const portResult = {
  fail<T>(msg = '', data?: T): PortResultType<T> {
    return {
      status: 'fail',
      message: msg,
      statusCode: 400,
      data,
      success: false,
    };
  },
  success<T>(msg = '', data?: T): PortResultType<T> {
    return {
      status: 'success',
      message: msg,
      statusCode: 200,
      data,
      success: true,
    };
  },
  error<T>(
    msg = '',
    data?: T,
    error?: { code: number; desc: string } | null,
  ): PortResultType<T> {
    return {
      status: 'error',
      message: msg,
      statusCode: 500,
      data,
      success: false,
      error,
    };
  },
  notFound<T>(msg = '', data?: T): PortResultType<T> {
    return {
      status: '404',
      message: msg,
      statusCode: 404,
      data,
      success: false,
    };
  },
  info<T>(msg = '', statusCode: number, data?: T): PortResultType<T> {
    return { status: 'error', message: msg, statusCode, data, success: true };
  },
};
