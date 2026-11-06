// 分页响应基础类

import { ApiProperty } from '@nestjs/swagger';

/**
 * 分页响应基础类
 */
export class PaginationDto<T> {
  @ApiProperty({
    description: '当前页数据列表（子类会覆盖为具体类型）',
    type: 'array',
    items: { type: 'object' },
    required: false,
  })
  contents: T[];

  // 每页大小
  pageSize: number;

  // 当前页码
  page: number;

  // 总记录数
  totalItems: number;

  // 总页数
  totalPages: number;

  // 是否有下一页
  hasNext: boolean;

  // 是否有上一页
  hasPrevious: boolean;

  constructor(options: {
    pageSize: number;
    page: number;
    totalItems: number;
    contents?: T[];
  }) {
    const { pageSize, page, totalItems, contents = [] } = options;
    this.pageSize = pageSize;
    this.page = page;
    this.totalItems = totalItems;
    this.contents = contents;
    this.totalPages = Math.ceil(totalItems / pageSize);
    this.hasNext = page < this.totalPages;
    this.hasPrevious = page > 1;
  }

  getLimitSize(): number {
    return Math.max(0, this.getEndRow() - this.getOffset());
  }

  getEndRow(): number {
    return Math.min(this.page * this.pageSize, this.totalItems);
  }

  getOffset(): number {
    return (this.page - 1) * this.pageSize;
  }
}

/**
 * 标准API响应格式
 */
export class ApiResponseDto<T> {
  // 是否成功
  success: boolean;

  // 响应数据
  data?: T;

  // 错误信息
  message?: string;

  // 错误代码
  code?: number;

  constructor(success: boolean, data?: T, message?: string, code?: number) {
    this.success = success;
    this.data = data;
    this.message = message;
    this.code = code;
  }

  static success<T>(data?: T, message?: string): ApiResponseDto<T> {
    return new ApiResponseDto(true, data, message);
  }

  static error<T>(message: string, code?: number): ApiResponseDto<T> {
    const dto = new ApiResponseDto<T>(false);
    dto.message = message;
    dto.code = code;
    return dto;
  }
}
