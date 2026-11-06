import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  IsUUID,
} from 'class-validator';

export class CheckColumnViewerTokenDto {
  @ApiProperty({
    description: '专栏 rid（8 位）',
    example: 'a1b2c3d4',
  })
  @IsString()
  @IsNotEmpty({ message: '专栏 rid 不能为空' })
  @Length(8, 8, { message: '专栏 rid 必须为 8 位' })
  rid: string;

  @ApiProperty({
    description: '观众登录 token',
  })
  @IsString()
  @IsNotEmpty({ message: 'token 不能为空' })
  token: string;

  @ApiPropertyOptional({
    description: '游客观众 ID（localStorage 中的游客 id，可选）',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'guestViewerId 必须为 UUID' })
  guestViewerId?: string;
}
