import { ApiProperty } from '@nestjs/swagger';
import { Viewer } from '../entity/viewer.entity';
import { ViewerOAuthResponseDto } from './viewer-oauth-response.dto';

export class ViewerResponseDto {
  @ApiProperty({
    description: '观众ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: '昵称',
    example: '张三',
  })
  nickname: string;

  @ApiProperty({
    description: '头像',
    example: 'https://example.com/avatar.jpg',
  })
  avatar: string;

  @ApiProperty({
    description: '邮箱',
    example: 'zhangsan@example.com',
  })
  email: string;

  @ApiProperty({
    description: '手机号',
    example: '13800138000',
  })
  phone: string;

  @ApiProperty({
    description: '用户姓名',
    example: '张三',
  })
  realName: string;

  @ApiProperty({
    description: '创建时间',
    example: '2023-01-01T00:00:00.000Z',
  })
  created_at: Date;

  @ApiProperty({
    description: '更新时间',
    example: '2023-01-01T00:00:00.000Z',
  })
  updated_at: Date;

  @ApiProperty({
    description: 'OAuth 账户信息',
    type: () => ViewerOAuthResponseDto,
    isArray: true,
    nullable: true,
  })
  oauthAccounts?: ViewerOAuthResponseDto[];

  @ApiProperty({
    description: '标签列表（标签名称）',
    type: String,
    isArray: true,
    nullable: true,
  })
  tags?: string[];

  @ApiProperty({ description: '是否被拉黑', example: false })
  isBlocked: boolean;

  @ApiProperty({ description: '是否已被激活', example: false })
  isActivated: boolean;

  constructor(
    viewer: Viewer,
    tags: string[],
    isBlocked: boolean = false,
    isActivated: boolean = false,
    realName: string = '',
  ) {
    console.log(tags);
    this.id = viewer.id;
    this.nickname = viewer.nickname;
    this.avatar = viewer.avatar;
    this.email = viewer.email;
    this.phone = viewer.phone;
    this.realName = realName || '';
    this.created_at = viewer.created_at;
    this.updated_at = viewer.updated_at;
    this.tags = tags;
    this.isBlocked = isBlocked;
    this.isActivated = isActivated;

    // 转换 OAuth 账户信息
    if (viewer.oauthAccounts && viewer.oauthAccounts.length > 0) {
      this.oauthAccounts = viewer.oauthAccounts.map((oauth) => ({
        id: oauth.id,
        provider: oauth.provider,
        openid: oauth.openid,
        unionid: oauth.unionid,
        nickname: oauth.nickname,
        avatar: oauth.avatar,
        created_at: oauth.created_at,
        updated_at: oauth.updated_at,
      }));
    }
  }
}
