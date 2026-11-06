import {
  WxLoginProgress,
  WxLoginProgressKey,
} from '../enums/wx-login-progress.enum';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { IsEnumKey } from '../../common/decorators/is-enum-key.decorator';
import { ApiProperty } from '@nestjs/swagger';

export class WxLoginProgressDTO {
  loginId: string;
  progress: WxLoginProgressKey;
  arriveAt?: number;
  registerIp?: string;
  registerUa?: string;
  trafficSourceReferrerHost?: string;
  trafficSourceUtmSource?: string;
  trafficSourceUtmTerm?: string;
  openId?: string;
  unionId?: string;
  expireTime?: number;
  expire?: boolean;

  isExpire(): boolean {
    return this.expireTime ? Date.now() > this.expireTime : false;
  }
}

export class GetWxLoginProgressDTO {
  @ApiProperty({
    description: '登录ID',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  loginId: string;

  @ApiProperty({
    description: '来源',
    required: false,
  })
  @IsString()
  @IsOptional()
  source: string = 'LOGIN_PAGE';
}

export class WxAppletUpdateLoginProgressDto {
  @ApiProperty({
    description: '登录ID',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  loginId: string;

  @ApiProperty({
    description: '进度',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  @IsEnumKey(WxLoginProgress)
  progress: string;
}
