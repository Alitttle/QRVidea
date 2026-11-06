import { alarm } from './alarm';

describe('alarm', () => {
  it('is a no-op and does not throw', async () => {
    await expect(
      alarm({ msg: 'should not send to dingtalk', tag: 'test' }),
    ).resolves.toBeUndefined();
  });
});
