import { SignApiUtil } from './sign-api.util';
import { getMD5String } from './utils';

describe('SignApiUtil', () => {
  describe('createPolyvPortSign', () => {
    it('should match check-default-badword doc: timestamp then word, MD5 upper hex', () => {
      const appSecret = 'mysecret';
      const timestamp = 1710000000000;
      const word = 'hello';
      const sign = SignApiUtil.createPolyvPortSign(
        { timestamp, word },
        appSecret,
      );
      const expected = getMD5String(
        `${appSecret}timestamp${timestamp}word${word}${appSecret}`,
      ).toUpperCase();
      expect(sign).toBe(expected);
    });
  });
});
