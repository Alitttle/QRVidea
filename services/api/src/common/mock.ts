// 使用 Proxy 代理，自动模拟所有用到的方法
export function createMock(init = false) {
  const mock: {
    [key: string | symbol]: jest.Mock;
  } = {};
  return new Proxy(mock, {
    get(target, prop) {
      if (init && prop === 'then') {
        return Promise.resolve();
      }
      if (mock[prop]) {
        return mock[prop];
      }
      const mockFn = jest.fn();
      mock[prop] = mockFn;
      return mockFn;
    },
  });
}
