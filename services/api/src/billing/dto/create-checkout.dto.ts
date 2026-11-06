import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateCheckoutDto {
  @IsInt()
  @Min(1)
  productId: number;

  @IsOptional()
  @IsString()
  locale?: string;

  /** 当前管理端 origin，用于 Stripe success/cancel 回跳（本地端口不固定） */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  returnOrigin?: string;
}
