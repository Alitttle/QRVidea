import { alarm } from './alarm';

describe('alarm', () => {
  it('is a no-op and does not throw', () => {
    expect(
      alarm({ msg: 'should not send to dingtalk', tag: 'test' }),
    ).toBeUndefined();
  });
});
