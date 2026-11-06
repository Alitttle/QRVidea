import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
} from 'class-validator';

class EncoderBasicDto {
  @ApiProperty({ description: '视频池 id' })
  @IsString()
  id: string;

  @ApiProperty({ description: '视频宽度' })
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  width: number;

  @ApiProperty({ description: '视频高度' })
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  height: number;
}

export class EncoderDoneCallbackDto extends EncoderBasicDto {
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  vedioBitrate: number;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  audioBitrate: number;

  @IsUrl()
  url: string;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  size: number;
}

export class EncoderProgressDto extends EncoderBasicDto {
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  @Max(100)
  progress: number;
}

export class EncoderFailDto extends EncoderBasicDto {
  @IsString()
  reason?: string;

  @IsString()
  reson?: string;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(1)
  failCount: number;

  @IsUrl()
  sourceUrl: string;

  @IsString()
  name: string;
}

export class SpriteDoneCallbackDto {
  @IsString()
  id: string;

  @IsUrl()
  url: string;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  width: number;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  height: number;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  count: number;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  rowCount: number;

  @Transform(({ value }) => Number(value))
  @IsNumber()
  duration: number;

  @IsString()
  jobName: string;

  @IsString()
  toDelJob: 'Y' | 'N';
}
