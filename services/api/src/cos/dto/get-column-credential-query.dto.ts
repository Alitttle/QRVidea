import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class GetColumnCredentialQueryDto {
  @ApiProperty({
    description: '专栏ID（8位字符串rid或数字columnId）',
    example: 'a1b2c3d4',
  })
  @IsNotEmpty({ message: '专栏ID不能为空' })
  @IsString({ message: '专栏ID必须是字符串' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : String(value),
  )
  @MaxLength(20, { message: '专栏ID不能超过20位' })
  rid: string;
}
