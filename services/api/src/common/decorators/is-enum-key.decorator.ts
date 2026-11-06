import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

/**
 * 自定义验证装饰器，用于验证值是否为枚举的键
 * @param enumType 枚举类型
 * @param validationOptions 验证选项
 * @returns 装饰器函数
 */
export function IsEnumKey(
  enumType: object,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isEnumKey',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [enumType],
      options: validationOptions,
      validator: {
        validate(value: string, args: ValidationArguments) {
          const enumType = args.constraints[0] as Record<string, string>;
          return Object.keys(enumType).includes(value);
        },
        defaultMessage(args: ValidationArguments) {
          const enumType = args.constraints[0] as Record<string, string>;
          return `${args.property} must be one of the following keys: ${Object.keys(enumType).join(', ')}`;
        },
      },
    });
  };
}
