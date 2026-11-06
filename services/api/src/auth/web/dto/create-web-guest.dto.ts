import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateWebGuestDto {
  @ApiProperty({
    description: '专栏 rid（8 位），且专栏发布渠道须为 web',
    example: 'a1b2c3d4',
  })
  @IsString()
  @IsNotEmpty({ message: '专栏 rid 不能为空' })
  @Length(8, 8, { message: '专栏 rid 必须为 8 位' })
  rid: string;
}
