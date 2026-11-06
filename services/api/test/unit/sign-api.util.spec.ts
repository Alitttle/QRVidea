import { SignApiUtil } from '../../src/common/sign-api.util';
import { getMD5String } from '../../src/common/utils';

describe('SignApiUtil', () => {
  describe('getLiveCommonParams', () => {
    it('should generate correct sign for given parameters', () => {
      // Arrange
      const params = {
        appId: 'test-app-id',
        channelId: 'test-channel-id',
        userId: 'test-user-id'
      };
      const secretKey = 'test-secret-key';

      // Act
      const result = SignApiUtil.getLiveCommonParams(params, secretKey);

      // Assert
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('sign');
      expect(result.appId).toBe(params.appId);
      expect(result.channelId).toBe(params.channelId);
      expect(result.userId).toBe(params.userId);

      // Verify the sign is generated correctly
      const sortedKeys = ['appId', 'channelId', 'timestamp', 'userId'].sort();
      const signStr = sortedKeys.reduce((result, key) => {
        return result + key + String(params[key as keyof typeof params] || result[key as keyof typeof result]);
      }, '');
      const expectedSign = getMD5String(secretKey + signStr + secretKey).toUpperCase();
      expect(result.sign).toBe(expectedSign);
    });

    it('should handle empty parameters', () => {
      // Arrange
      const params = {};
      const secretKey = 'test-secret-key';

      // Act
      const result = SignApiUtil.getLiveCommonParams(params, secretKey);

      // Assert
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('sign');

      // Verify the sign is generated correctly
      const signStr = 'timestamp' + result.timestamp;
      const expectedSign = getMD5String(secretKey + signStr + secretKey).toUpperCase();
      expect(result.sign).toBe(expectedSign);
    });

    it('should handle parameters with special characters', () => {
      // Arrange
      const params = {
        param1: 'value with spaces',
        param2: 'special@chars!',
        param3: '123'
      };
      const secretKey = 'test-secret-key';

      // Act
      const result = SignApiUtil.getLiveCommonParams(params, secretKey);

      // Assert
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('sign');
      expect(result.param1).toBe(params.param1);
      expect(result.param2).toBe(params.param2);
      expect(result.param3).toBe(params.param3);

      // Verify the sign is generated correctly
      const sortedKeys = ['param1', 'param2', 'param3', 'timestamp'].sort();
      const signStr = sortedKeys.reduce((result, key) => {
        return result + key + String(params[key as keyof typeof params] || result[key as keyof typeof result]);
      }, '');
      const expectedSign = getMD5String(secretKey + signStr + secretKey).toUpperCase();
      expect(result.sign).toBe(expectedSign);
    });

    it('should handle parameters with null and undefined values', () => {
      // Arrange
      const params = {
        param1: null,
        param2: 'value',
        param3: null,
        param4: undefined
      };
      const secretKey = 'test-secret-key';

      // Act
      const result = SignApiUtil.getLiveCommonParams(params, secretKey);

      // Assert
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('sign');
      expect(result.param1).toBe(null);
      expect(result.param2).toBe(params.param2);
      expect(result.param3).toBe(null);
      expect(result.param4).toBe(undefined);

      // Verify the sign is generated correctly - null and undefined values should be excluded from sign
      const sortedKeys = ['param2', 'timestamp'].sort();
      const signStr = sortedKeys.reduce((result, key) => {
        return result + key + String(params[key as keyof typeof params] || result[key as keyof typeof result]);
      }, '');
      const expectedSign = getMD5String(secretKey + signStr + secretKey).toUpperCase();
      expect(result.sign).toBe(expectedSign);
    });
  });
}); 