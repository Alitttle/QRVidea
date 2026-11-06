import { 
  getUUID, 
  parseJson, 
  isObject, 
  delay, 
  generateCode, 
  getMD5String, 
  sha1, 
  getLittleSHA1, 
  getRandStr, 
  isNumber, 
  getTimestamp,
  sanitizeFilename,
  sanitizeDbText,
  unknownToString,
} from '../../src/common/utils';

describe('getUUID', () => {
  it('should generate a string of specified length', () => {
    const size = 16;
    const result = getUUID(size);
    expect(result.length).toBe(size);
  });

  it('should generate different UUIDs on each call', () => {
    const size = 16;
    const result1 = getUUID(size);
    const result2 = getUUID(size);
    expect(result1).not.toBe(result2);
  });

  it('should only contain hexadecimal characters', () => {
    const size = 16;
    const result = getUUID(size);
    expect(result).toMatch(/^[0-9a-f]+$/i);
  });

  it('should use default size (32) when size is 0 or negative', () => {
    const result1 = getUUID(0);
    const result2 = getUUID(-5);
    expect(result1.length).toBe(32);
    expect(result2.length).toBe(32);
  });

  it('should generate 1000 unique UUIDs', () => {
    const uuids = new Set();
    for (let i = 0; i < 1000; i++) {
      uuids.add(getUUID(16));
    }
    expect(uuids.size).toBe(1000);
  });

  it('should handle different size values', () => {
    const sizes = [8, 16, 24, 32];
    sizes.forEach(size => {
      const result = getUUID(size);
      expect(result.length).toBe(size);
    });
  });

  it('should truncate UUID to 32 characters when size exceeds 32', () => {
    const result = getUUID(40);
    expect(result.length).toBe(32);
  });
});

describe('parseJson', () => {
  it('should parse valid JSON string to object', () => {
    const input = '{"name": "test", "value": 123}';
    const result = parseJson(input);
    expect(result).toEqual({ name: 'test', value: 123 });
  });

  it('should return null for invalid JSON', () => {
    const result = parseJson('invalid json');
    expect(result).toBeNull();
  });

  it('should parse array JSON as object (arrays are objects)', () => {
    const result = parseJson('[1, 2, 3]');
    expect(result).toEqual([1, 2, 3]);
  });

  it('should return null for non-object JSON (string)', () => {
    const result = parseJson('"just a string"');
    expect(result).toBeNull();
  });

  it('should handle non-string input', () => {
    const result = parseJson(123);
    expect(result).toBeNull();
  });
});

describe('isObject', () => {
  it('should return true for objects', () => {
    expect(isObject({})).toBe(true);
    expect(isObject({ key: 'value' })).toBe(true);
    expect(isObject(new Date())).toBe(true);
    expect(isObject([])).toBe(true); // Arrays are objects
  });

  it('should return false for null', () => {
    expect(isObject(null)).toBe(false);
  });

  it('should return false for primitives', () => {
    expect(isObject(123)).toBe(false);
    expect(isObject('string')).toBe(false);
    expect(isObject(true)).toBe(false);
    expect(isObject(undefined)).toBe(false);
  });
});

describe('delay', () => {
  it('should delay execution for specified time', async () => {
    const start = Date.now();
    await delay(100);
    const end = Date.now();
    expect(end - start).toBeGreaterThanOrEqual(95); // Allow some tolerance
  });

  it('should resolve without value', async () => {
    const result = await delay(10);
    expect(result).toBeUndefined();
  });
});

describe('generateCode', () => {
  it('should generate 6-digit code by default', () => {
    const code = generateCode();
    expect(code).toMatch(/^\d{6}$/);
  });

  it('should generate code of specified length', () => {
    const code4 = generateCode(4);
    const code8 = generateCode(8);
    expect(code4).toMatch(/^\d{4}$/);
    expect(code8).toMatch(/^\d{8}$/);
  });

  it('should generate different codes', () => {
    const code1 = generateCode();
    const code2 = generateCode();
    // Allow possibility they might be the same, just check format
    expect(code1).toMatch(/^\d{6}$/);
    expect(code2).toMatch(/^\d{6}$/);
  });
});

describe('getMD5String', () => {
  it('should generate MD5 hash', () => {
    const result = getMD5String('test');
    expect(result).toBe('098f6bcd4621d373cade4e832627b4f6');
  });

  it('should generate different hashes for different inputs', () => {
    const hash1 = getMD5String('test1');
    const hash2 = getMD5String('test2');
    expect(hash1).not.toBe(hash2);
  });
});

describe('sha1', () => {
  it('should generate SHA1 hash', () => {
    const result = sha1('test');
    expect(result).toBe('a94a8fe5ccb19ba61c4c0873d391e987982fbbd3');
  });

  it('should generate 40 character hash', () => {
    const result = sha1('any string');
    expect(result).toHaveLength(40);
  });
});

describe('getLittleSHA1', () => {
  it('should generate 20 character SHA1 substring', () => {
    const result = getLittleSHA1('test');
    expect(result).toHaveLength(20);
    expect(result).toBe('A94A8FE5CCB19BA61C4C');
  });
});

describe('getRandStr', () => {
  it('should generate random string of specified length', () => {
    const result = getRandStr(10);
    expect(result).toHaveLength(10);
    expect(result).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it('should return empty string for zero length', () => {
    const result = getRandStr(0);
    expect(result).toBe('');
  });

  it('should return empty string for negative length', () => {
    const result = getRandStr(-5);
    expect(result).toBe('');
  });

  it('should generate different strings', () => {
    const str1 = getRandStr(20);
    const str2 = getRandStr(20);
    expect(str1).not.toBe(str2);
  });
});

describe('isNumber', () => {
  it('should return true for numbers', () => {
    expect(isNumber(123)).toBe(true);
    expect(isNumber(0)).toBe(true);
    expect(isNumber(-45)).toBe(true);
    expect(isNumber(3.14)).toBe(true);
  });

  it('should return true for valid numeric strings', () => {
    expect(isNumber('123')).toBe(true);
    expect(isNumber('0')).toBe(true);
    expect(isNumber('3.14')).toBe(true);
    expect(isNumber('0.5')).toBe(true);
  });

  it('should return false for invalid strings', () => {
    expect(isNumber('')).toBe(false);
    expect(isNumber('abc')).toBe(false);
    expect(isNumber('12abc')).toBe(false);
    expect(isNumber(' 123 ')).toBe(false);
  });

  it('should return false for non-numeric types', () => {
    expect(isNumber(null)).toBe(false);
    expect(isNumber(undefined)).toBe(false);
    expect(isNumber({})).toBe(false);
    expect(isNumber([])).toBe(false);
    expect(isNumber(true)).toBe(false);
  });
});

describe('getTimestamp', () => {
  it('should return current timestamp when no options provided', () => {
    const now = Date.now();
    const result = getTimestamp();
    expect(result).toBeCloseTo(now, -2); // Within 100ms
  });

  it('should add years to current date', () => {
    const now = Date.now();
    const result = getTimestamp({ year: 1 });
    const expected = new Date();
    expected.setFullYear(expected.getFullYear() + 1);
    expect(result).toBeCloseTo(expected.getTime(), -3);
  });

  it('should add months to current date', () => {
    const now = Date.now();
    const result = getTimestamp({ month: 2 });
    const expected = new Date();
    expected.setMonth(expected.getMonth() + 2);
    expect(result).toBeCloseTo(expected.getTime(), -3);
  });

  it('should add days to current date', () => {
    const result = getTimestamp({ day: 7 });
    const expected = new Date();
    expected.setDate(expected.getDate() + 7);
    expect(result).toBeCloseTo(expected.getTime(), -3);
  });

  it('should add hours, minutes, and seconds', () => {
    const result = getTimestamp({ hour: 2, minute: 30, second: 45 });
    const expected = new Date();
    expected.setHours(expected.getHours() + 2);
    expected.setMinutes(expected.getMinutes() + 30);
    expected.setSeconds(expected.getSeconds() + 45);
    expect(result).toBeCloseTo(expected.getTime(), -3);
  });

  it('should handle negative values', () => {
    const result = getTimestamp({ day: -1 });
    const expected = new Date();
    expected.setDate(expected.getDate() - 1);
    expect(result).toBeCloseTo(expected.getTime(), -3);
  });
});

describe('sanitizeFilename', () => {
  it('should strip emoji while keeping Chinese and extension', () => {
    expect(sanitizeFilename('🔒【第十三节】关系与逻辑.mp4')).toBe(
      '【第十三节】关系与逻辑.mp4',
    );
  });

  it('should sanitize emoji in extension', () => {
    expect(sanitizeFilename('video.🔒mp4')).toBe('video.mp4');
  });

  it('should use fallback base name when only emoji remains', () => {
    expect(sanitizeFilename('🔒.mp4')).toBe('file.mp4');
  });
});

describe('sanitizeDbText', () => {
  it('should strip emoji from title text', () => {
    expect(sanitizeDbText('🔒【第十三节】关系与逻辑.mp4')).toBe(
      '【第十三节】关系与逻辑.mp4',
    );
  });
});

describe('unknownToString', () => {
  it('should return string as-is', () => {
    expect(unknownToString('hello')).toBe('hello');
  });

  it('should stringify number and boolean', () => {
    expect(unknownToString(12)).toBe('12');
    expect(unknownToString(true)).toBe('true');
  });

  it('should return fallback for object, array, null and undefined', () => {
    expect(unknownToString({ a: 1 }, '')).toBe('');
    expect(unknownToString([1], '')).toBe('');
    expect(unknownToString(null, 'x')).toBe('x');
    expect(unknownToString(undefined, 'x')).toBe('x');
  });
});