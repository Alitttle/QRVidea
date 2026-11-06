import {
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  IsArray,
  Min,
  Max,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/**
 * 视频过滤参数DTO
 * 对应Java中的VideoFilterParam
 */
export class VideoFilterParamDto {
  /**
   * 视频名称或vid匹配
   */
  @IsOptional()
  @IsString()
  keyword?: string | null;

  /**
   * 视频标签，模糊匹配
   */
  @IsOptional()
  @IsString()
  tag?: string;

  /**
   * 筛选的状态
   */
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsNumber({}, { each: true })
  status?: number[];

  /**
   * 过滤的cateIds
   */
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsNumber({}, { each: true })
  cateIds?: number[];

  /**
   * 播放列表ID
   */
  @IsOptional()
  @IsString()
  videoid?: string;

  /**
   * 视频池ID
   */
  @IsOptional()
  @IsString()
  videoPoolId?: string | null;

  /**
   * 是否包含子分类的视频, 默认为true
   */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  containSubCata?: boolean;

  /**
   * 账号ID,不通过接口传值
   */
  @IsOptional()
  @IsString()
  userid?: string;

  /**
   * 子账号ID，不通过接口传值，从session中获取
   */
  @IsOptional()
  @IsString()
  childUserid?: string | null;

  /**
   * 视频加密类型：null 获取所有，0 非加密视频，1 加密视频
   */
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  seed?: number;

  /**
   * 上传者名称
   */
  @IsOptional()
  @IsString()
  uploader?: string | null;

  /**
   * 开始时间
   */
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  startTime?: number;

  /**
   * 结束时间
   */
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  endTime?: number;

  /**
   * 最后修改的开始时间
   */
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  startModifyTime?: number;

  /**
   * 最后修改的结束时间
   */
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  endModifyTime?: number;

  /**
   * 是否开启了授权播放，非必须，默认查询全部
   */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  playAuthEnable?: boolean;

  /**
   * 排序规则，非必须
   */
  @IsOptional()
  @IsString()
  sortType?: string;

  /**
   * 查询结果是否剔除已删除视频（回收站视频），默认剔除
   */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  excludedDeleted?: boolean = true;
}
