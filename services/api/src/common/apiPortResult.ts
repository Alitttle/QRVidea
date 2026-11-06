import { applyDecorators, Type } from '@nestjs/common';
import { ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import { PortResultType } from './common';
import {
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

export const ApiPortResult = <TModel extends Type<unknown>>(model?: TModel) => {
  const allOf: (SchemaObject | ReferenceObject)[] = [
    { $ref: getSchemaPath(PortResultType) },
  ];
  if (model) {
    allOf.push({
      properties: {
        data: {
          allOf: [{ $ref: getSchemaPath(model) }],
        },
      },
    });
  }
  return applyDecorators(
    ApiOkResponse({
      schema: { allOf },
    }),
  );
};
