import { shouldLogQueries, shouldSynchronizeSchema } from './data-source';

describe('shouldSynchronizeSchema', () => {
  it('云端本地联调允许 synchronize', () => {
    expect(shouldSynchronizeSchema('local', 'cloud')).toBe(true);
  });

  it('私有化本地调试禁止 synchronize', () => {
    expect(shouldSynchronizeSchema('local', 'private')).toBe(false);
  });

  it('非 local 环境禁止 synchronize', () => {
    expect(shouldSynchronizeSchema('production', 'cloud')).toBe(false);
    expect(shouldSynchronizeSchema('development', 'private')).toBe(false);
  });
});

describe('shouldLogQueries', () => {
  afterEach(() => {
    delete process.env.TYPEORM_LOGGING;
  });

  it('私有化本地默认不打印 SQL', () => {
    expect(shouldLogQueries('local', 'private')).toBe(false);
  });

  it('私有化本地可用 TYPEORM_LOGGING=true 打开', () => {
    process.env.TYPEORM_LOGGING = 'true';
    expect(shouldLogQueries('local', 'private')).toBe(true);
  });

  it('非 local 环境不打印 SQL', () => {
    expect(shouldLogQueries('production', 'private')).toBe(false);
  });
});
