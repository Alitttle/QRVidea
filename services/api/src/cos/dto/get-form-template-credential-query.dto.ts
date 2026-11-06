import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class GetFormTemplateCredentialQueryDto {
  @ApiProperty({
    description: '信息登记模板 ID（column_form_template.id）',
    example: 1,
  })
  @Type(() => Number)
  @IsInt({ message: '表单模板ID必须是整数' })
  @Min(1, { message: '表单模板ID无效' })
  formTemplateId: number;
}
