/**
 * NestJS Swagger 循环依赖补丁
 *
 * 修复 SWC 编译后 design:type 异常导致的问题：
 * - 数组索引 key ('0','1'...): design:type 变为 [Class]，literalObj[key] 为类构造函数
 * - 枚举键 key ('PENDING_REVIEW'...): design:type 变为 enum 对象，literalObj[key] 为原始值
 *
 * 上述情况下 metadata 缺少 type 或为原始值，导致 createNotBuiltInTypeReference 收到
 * trueMetadataType=undefined 报错。
 */

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
// 补丁需 require 内部模块并改写其 prototype，上述规则在此场景下不适用

export function applySwaggerCircularDependencyPatch(): void {
  try {
    const schemaFactoryModule = require('@nestjs/swagger/dist/services/schema-object-factory');
    const SchemaObjectFactory = schemaFactoryModule.SchemaObjectFactory;

    if (!SchemaObjectFactory) return;

    // 补丁 1：mergePropertyWithMetadata
    if (SchemaObjectFactory.prototype?.mergePropertyWithMetadata) {
      const originalMerge =
        SchemaObjectFactory.prototype.mergePropertyWithMetadata;
      const isArrayIndex = (k: string) => /^\d+$/.test(k);

      SchemaObjectFactory.prototype.mergePropertyWithMetadata = function (
        key: string,
        prototype: unknown,
        schemas: Record<string, unknown>,
        pendingSchemaRefs: string[],
        metadata:
          | Record<string, unknown>
          | (new (...args: unknown[]) => unknown),
      ) {
        const meta = metadata;
        const rawType = typeof meta === 'function' ? meta : meta?.type;

        if (isArrayIndex(key) || typeof meta === 'function') {
          if (typeof rawType === 'function') {
            const ClassRef = rawType as new (...args: unknown[]) => unknown;
            metadata = {
              type: () => ClassRef,
              isArray:
                isArrayIndex(key) ||
                (meta as Record<string, unknown>)?.isArray === true,
            };
          } else {
            metadata = {
              type: () => Object,
              isArray: isArrayIndex(key),
            };
          }
        } else if (
          typeof meta === 'string' ||
          typeof meta === 'number' ||
          typeof meta === 'boolean'
        ) {
          const Ctor =
            typeof meta === 'string'
              ? String
              : typeof meta === 'number'
                ? Number
                : Boolean;
          metadata = { type: Ctor };
        }

        return originalMerge.call(
          this,
          key,
          prototype,
          schemas,
          pendingSchemaRefs,
          metadata,
        );
      };
    }

    // 补丁 2：createNotBuiltInTypeReference
    if (SchemaObjectFactory.prototype?.createNotBuiltInTypeReference) {
      const originalCreate =
        SchemaObjectFactory.prototype.createNotBuiltInTypeReference;

      SchemaObjectFactory.prototype.createNotBuiltInTypeReference = function (
        key: string,
        metadata: Record<string, unknown> & {
          type?: unknown;
          isArray?: boolean;
        },
        trueMetadataType: unknown,
        schemas: Record<string, unknown>,
        pendingSchemaRefs: string[],
      ) {
        let resolvedType = trueMetadataType;

        if (resolvedType === undefined) {
          if (typeof metadata === 'function') {
            resolvedType = metadata;
            metadata = { type: metadata, isArray: true };
          } else if (
            metadata?.type !== undefined &&
            typeof metadata.type === 'function'
          ) {
            resolvedType = metadata.type;
          }
        }

        if (resolvedType === undefined) {
          throw new Error(
            `A circular dependency has been detected (property key: "${key}"). Please, make sure that each side of a bidirectional relationships are using lazy resolvers ("type: () => ClassType").`,
          );
        }

        return originalCreate.call(
          this,
          key,
          metadata,
          resolvedType,
          schemas,
          pendingSchemaRefs,
        );
      };
    }
  } catch {
    // 忽略补丁失败，使用默认行为
  }
}
