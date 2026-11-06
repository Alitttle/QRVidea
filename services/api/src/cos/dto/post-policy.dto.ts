import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 小程序（手机版）PostObject 直传所需的签名结果（D3 / D7 / T9）。
 *
 * 小程序侧 `wx.uploadFile({ url: host, filePath, name: 'file', formData: {...} })`，
 * formData 必须带 `x-oss-security-token`（用 STS 凭证签名时必传）。
 */
export class PostPolicyDto {
  @ApiProperty({
    description:
      'PostObject 上传地址（阿里 OSS bucket 域，需配到小程序 uploadFile 合法域名）',
    example: 'https://polyvupload.oss-cn-shenzhen.aliyuncs.com',
  })
  host: string;

  @ApiProperty({
    description:
      'OSS object key 前缀（policy 用 starts-with 约束），小程序需以它开头拼 key',
    example: 'uploadvideo/202609/',
  })
  dir: string;

  @ApiProperty({
    description:
      'base64 后的 policy（conditions 含 content-length-range 与 starts-with $key）',
  })
  policy: string;

  @ApiProperty({
    description:
      'base64(HMAC-SHA1(policy, STS accessKeySecret))，对应表单字段 signature',
  })
  signature: string;

  @ApiProperty({
    description: 'STS 临时 AccessKeyId，对应表单字段 OSSAccessKeyId',
  })
  accessKeyId: string;

  @ApiProperty({
    description: 'STS 安全令牌，对应表单字段 x-oss-security-token（**必传**）',
  })
  securityToken: string;

  @ApiProperty({
    description: 'policy 过期时间（ISO 字符串，不会超过 STS 凭证的过期时间）',
  })
  expiration: string;

  @ApiProperty({
    description: '单个文件大小上限（byte），超限 OSS 直接返回 400（D7：500MB）',
    example: 524288000,
  })
  maxFileSize: number;

  @ApiPropertyOptional({
    description:
      'OSS domain（无协议），便于拼 fileUrl=`https://{domain}/{key}`；素材 post-policy 会返回',
    example: 'cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
  })
  domain?: string;
}
