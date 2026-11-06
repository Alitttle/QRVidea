import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** column-token-expired 响应（含续签 newToken） */
export class CheckColumnViewerTokenResponseDto {
  @ApiProperty({ description: 'token 是否过期', example: false })
  expired: boolean;

  @ApiPropertyOptional({
    description:
      'KV 中无原 token 但专栏支持游客且游客 id 有效时签发的新 token（观看端应写入 localStorage）',
  })
  newToken?: string;
}
