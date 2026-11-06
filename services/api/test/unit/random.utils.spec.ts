import { getRandStr } from '../../src/common/utils';

describe('RandomUtils', () => {
  describe('getRandStr', () => {
    it('should generate a string of specified length', () => {
      const length = 10;
      const result = getRandStr(length);
      expect(result.length).toBe(length);
    });

    it('should generate different strings on each call', () => {
      const length = 10;
      const result1 = getRandStr(length);
      const result2 = getRandStr(length);
      expect(result1).not.toBe(result2);
    });

    it('should only contain valid characters', () => {
      const length = 20;
      const result = getRandStr(length);
      const validChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890';
      for (const char of result) {
        expect(validChars).toContain(char);
      }
    });

    it('should handle zero length', () => {
      const result = getRandStr(0);
      expect(result).toBe('');
    });

    it('should handle negative length', () => {
      const result = getRandStr(-5);
      expect(result).toBe('');
    });
  });
}); 