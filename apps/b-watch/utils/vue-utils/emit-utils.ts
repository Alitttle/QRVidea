type EmitFuncType<P = void> = (arg: P) => void;

export type ObjectEmitsOptions = Record<
  string,
  ((...args: any[]) => any) | null
>;

export type UnionToIntersection<U> = (
  U extends any ? (k: U) => void : never
) extends (k: infer I) => void
  ? I
  : never

export type EmitFn<
  Options = ObjectEmitsOptions,
  Event extends keyof Options = keyof Options,
  ReturnType extends void = void
> = Options extends Array<infer V>
  ? (event: V, ...args: any[]) => ReturnType
  : {} extends Options // if the emit is empty object (usually the default value for emit) should be converted to function
  ? (event: string, ...args: any[]) => ReturnType
  : UnionToIntersection<
      {
        [key in Event]: Options[key] extends (...args: infer Args) => any
          ? (event: key, ...args: Args) => ReturnType
          : (event: key, ...args: any[]) => ReturnType
      }[Event]
    >;

/**
 * 创建 emit 配置的空函数
 */
export const emitFunc = <P = void>(): EmitFuncType<P> => (() => true) as EmitFuncType<P>;

export type VueEmit<F extends () => ObjectEmitsOptions> = EmitFn<ReturnType<F>>;

type UpdateEmitReturn<K extends string, P = void> = Record<`update:${K}`, EmitFuncType<P>>;

export function updateModelEmit<K extends string, P>(field: K) {
  return {
    [`update:${field}`]: () => true,
  } as unknown as UpdateEmitReturn<K, P>;
}
