import { ApiProperty } from '@nestjs/swagger';

export class CheckViewerTokenResponseDto {
  @ApiProperty({ description: 'token 是否过期', example: false })
  expired: boolean;
}
