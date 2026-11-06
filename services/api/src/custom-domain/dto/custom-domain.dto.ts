import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  CustomDomainCertType,
  CustomDomainFailedStage,
  CustomDomainStatus,
} from '../enum/custom-domain-status.enum';

export class SubmitCustomDomainDto {
  @ApiProperty({ description: '客户子域，如 video.customer.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  aliasName: string;

  @ApiPropertyOptional({
    enum: CustomDomainCertType,
    default: CustomDomainCertType.PLATFORM,
  })
  @IsOptional()
  @IsEnum(CustomDomainCertType)
  certType?: CustomDomainCertType;

  @ApiPropertyOptional({
    description: '自有证书 PEM（certType=custom 时必填）',
  })
  @IsOptional()
  @IsString()
  certificatePem?: string;

  @ApiPropertyOptional({ description: '自有证书私钥 PEM' })
  @IsOptional()
  @IsString()
  privateKeyPem?: string;
}

export class RetryCustomDomainDto {
  @ApiPropertyOptional({ enum: CustomDomainCertType })
  @IsOptional()
  @IsEnum(CustomDomainCertType)
  certType?: CustomDomainCertType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  certificatePem?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  privateKeyPem?: string;
}

export class CustomDomainCurrentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  aliasName: string;

  @ApiProperty()
  targetName: string;

  @ApiProperty({ enum: CustomDomainStatus })
  status: CustomDomainStatus;

  @ApiProperty({ enum: CustomDomainCertType })
  certType: CustomDomainCertType;

  @ApiPropertyOptional()
  failedReason?: string | null;

  @ApiPropertyOptional({ enum: CustomDomainFailedStage })
  failedStage?: CustomDomainFailedStage | null;

  @ApiProperty()
  cnameRecordType: string;

  @ApiProperty()
  cnameHostRecord: string;

  @ApiProperty()
  cnameTarget: string;

  @ApiPropertyOptional({
    description:
      '最近一次 CheckCnameStatus 结果：active / moved / invalid（仅手动校验 sync 时返回）',
  })
  cnameCheckStatus?: string | null;

  @ApiProperty()
  updatedAt: Date;
}

export class AssertAccessDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  host: string;

  @ApiProperty({
    enum: ['column', 'custom_page', 'video', 'album', 'material'],
  })
  @IsString()
  @IsNotEmpty()
  pageType: 'column' | 'custom_page' | 'video' | 'album' | 'material';

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  resourceId: string;
}
