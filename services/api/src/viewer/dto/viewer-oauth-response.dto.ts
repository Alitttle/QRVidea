import { ApiProperty } from '@nestjs/swagger';
import { OAuthProvider } from '../entity/viewer-oauth.entity';

export class ViewerOAuthResponseDto {
  @ApiProperty({
    description: 'OAuth 记录ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: '第三方认证提供商',
    enum: OAuthProvider,
    example: OAuthProvider.WEIXIN,
  })
  provider: OAuthProvider;

  @ApiProperty({
    description: '微信 openid / unionid / apple sub',
    example: 'o6_bmjrPTlm6_2sgVt7hMZOPfL2M',
  })
  openid: string;

  @ApiProperty({
    description: '微信 unionid（可选）',
    example: 'o6_bmasdasdsad6_2sgVt7hMZOPfL2M',
  })
  unionid: string;

  @ApiProperty({
    description: '当时拉取的微信昵称',
    example: '微信用户',
  })
  nickname: string;

  @ApiProperty({
    description: '当时拉取的头像',
    example: 'https://thirdwx.qlogo.cn/mmopen/vi_32/xxx',
  })
  avatar: string;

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
}
