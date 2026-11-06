import {
  parseJavaSerializedString,
  parseSpringSessionAttributes,
  hgetallReplyToHash,
} from './spring-session.util';

describe('spring-session.util', () => {
  it('parses java serialized userid from spring session redis', () => {
    const raw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x0a]),
      Buffer.from('obc91664ae', 'utf8'),
    ]);

    expect(parseJavaSerializedString(raw)).toBe('obc91664ae');
  });

  it('fails to parse jdk serialized string when redis value is utf8 string', () => {
    const raw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x0a]),
      Buffer.from('p7db5b91c3', 'utf8'),
    ]);
    const corrupted = raw.toString('utf8');

    expect(parseJavaSerializedString(corrupted)).toBeNull();
    expect(parseJavaSerializedString(raw)).toBe('p7db5b91c3');
  });

  it('parses hgetall buffer reply', () => {
    const useridRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x0a]),
      Buffer.from('p7db5b91c3', 'utf8'),
    ]);
    const emailRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x15]),
      Buffer.from('kubo_dyj001@polyv.com', 'utf8'),
    ]);

    const hash = hgetallReplyToHash([
      Buffer.from('sessionAttr:userid'),
      useridRaw,
      Buffer.from('sessionAttr:email'),
      emailRaw,
    ]);

    const attrs = parseSpringSessionAttributes(hash);

    expect(attrs.userid).toBe('p7db5b91c3');
    expect(attrs.email).toBe('kubo_dyj001@polyv.com');
  });

  it('parses spring session attributes hash', () => {
    const useridRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x0a]),
      Buffer.from('obc91664ae', 'utf8'),
    ]);
    const emailRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x11]),
      Buffer.from('2114405190@qq.com', 'utf8'),
    ]);

    const attrs = parseSpringSessionAttributes({
      'sessionAttr:userid': useridRaw,
      'sessionAttr:email': emailRaw,
    });

    expect(attrs.userid).toBe('obc91664ae');
    expect(attrs.email).toBe('2114405190@qq.com');
  });
});
