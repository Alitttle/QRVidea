import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Type,
  Inject,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';

@Injectable()
class AnyOfAuthGuard implements CanActivate {
  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly guards: Type<CanActivate>[],
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    for (const Guard of this.guards) {
      // 使用 ModuleRef 动态创建 Guard 实例
      const guard = this.moduleRef.get(Guard, { strict: false });
      try {
        if (guard && (await guard.canActivate(context))) {
          return true;
        }
      } catch (error) {
        console.log('error', error);
      }
    }
    return false;
  }
}

export function createAnyOfAuthGuard(
  guards: Type<CanActivate>[],
): Type<CanActivate> {
  @Injectable()
  class DynamicAnyOfAuthGuard extends AnyOfAuthGuard {
    constructor(moduleRef: ModuleRef) {
      super(moduleRef, guards);
    }
  }
  return DynamicAnyOfAuthGuard;
}
