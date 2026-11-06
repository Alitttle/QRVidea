import { EventEmitter } from '@polyv/utils/es/event';

export const emitter = new EventEmitter();

export const useEmitterListener = (
  event: string,
  fn: (...args: any[]) => unknown,
  options: {
    /** 监听时机 */
    listenMoment?: 'mounted' | 'setup',
  } = {}
) => {
  const { listenMoment = 'mounted' } = options;

  if (listenMoment === 'mounted') {
    onMounted(() => {
      emitter.on(event, fn);
    });
  } else if (listenMoment === 'setup') {
    emitter.on(event, fn);
  }

  onBeforeUnmount(() => {
    emitter.off(event, fn);
  });
};

export * from './events';
