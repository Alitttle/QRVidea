import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export class WxBase {
  appId: string;
  appSecret: string;
}

export class GetWxAppletQRCodeReq extends WxBase {
  page: string;
  envVersion: string;
  scene: string = `t=${Date.now()}`;
  qrCodeWidth: number;
}

export class GetWxAppletQRCodeVO {
  loginId?: string;
  qrCodeBase64: string;
  scene: string;
}

export class WrappedResponse<T> {
  code: number;
  message: string;
  data: T;

  isSuccess(): boolean {
    return this.code === 200;
  }
}

// 自定义验证装饰器
export function HasCodeOrJsCode(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'hasCodeOrJsCode',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const obj = args.object as WxAppletLoginDto;
          return !!(obj.jsCode || obj.code);
        },
        defaultMessage() {
          return 'jsCode 和 code 至少需要提供一个';
        },
      },
    });
  };
}

export class WxAppletLoginDto {
  @ApiProperty({
    description: '登录ID',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  loginId: string;

  @ApiProperty({
    description: 'JSCode',
    required: false,
  })
  @IsString()
  @IsOptional()
  jsCode?: string;

  @ApiProperty({
    description: 'Code',
    required: false,
  })
  @IsString()
  @IsOptional()
  code?: string;

  @HasCodeOrJsCode()
  _validate: boolean;
}

export class WrappedResponseDto<T = unknown> {
  code: number;
  message: string;
  data?: T;

  static success<T>(data?: T): WrappedResponseDto<T> {
    const response = new WrappedResponseDto<T>();
    response.code = 200;
    response.message = 'success';
    response.data = data;
    return response;
  }

  static fail(message: string, data?: unknown): WrappedResponseDto {
    const response = new WrappedResponseDto();
    response.code = 500;
    response.message = message;
    response.data = data;
    return response;
  }
}

export class GetWxAppletUserPhoneReqDto extends WxBase {
  code: string;
}

export class GetWxUserPhoneNumberDto {
  purePhoneNumber: string;
  countryCode: number;
  phoneNumber: string;
}
