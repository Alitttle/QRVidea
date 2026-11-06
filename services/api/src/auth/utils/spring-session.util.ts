const JAVA_STREAM_MAGIC = Buffer.from([0xac, 0xed, 0x00, 0x05]);
const TC_STRING = 0x74;

function toBuffer(raw: string | Buffer): Buffer {
  if (Buffer.isBuffer(raw)) {
    return raw;
  }
  return Buffer.from(raw, 'latin1');
}

/**
 * 解析 Spring Session Redis 中 JDK 序列化的 java.lang.String 值。
 */
export function parseJavaSerializedString(raw: string | Buffer): string | null {
  const buf = toBuffer(raw);
  if (buf.length < 7) {
    return null;
  }
  if (!buf.subarray(0, 4).equals(JAVA_STREAM_MAGIC)) {
    return null;
  }
  if (buf[4] !== TC_STRING) {
    return null;
  }
  const length = buf.readUInt16BE(5);
  const end = 7 + length;
  if (buf.length < end) {
    return null;
  }
  return buf.subarray(7, end).toString('utf8');
}

export type SpringSessionAttributes = {
  userid?: string;
  email?: string;
  name?: string;
  webDomain?: string;
  isAdministrator?: boolean;
};

/** Convert HGETALL buffer reply to field map. */
export function hgetallReplyToHash(reply: Buffer[]): Record<string, Buffer> {
  const result: Record<string, Buffer> = {};
  for (let i = 0; i < reply.length; i += 2) {
    result[reply[i].toString('utf8')] = reply[i + 1];
  }
  return result;
}

export function parseSpringSessionAttributes(
  hash: Record<string, string | Buffer>,
): SpringSessionAttributes {
  const result: SpringSessionAttributes = {};

  for (const [key, value] of Object.entries(hash)) {
    if (!key.startsWith('sessionAttr:')) {
      continue;
    }
    const attr = key.slice('sessionAttr:'.length);
    if (
      attr === 'userid' ||
      attr === 'email' ||
      attr === 'name' ||
      attr === 'webDomain'
    ) {
      const parsed = parseJavaSerializedString(value);
      if (parsed) {
        result[attr] = parsed;
      }
      continue;
    }
    if (attr === 'isAdministrator') {
      const buf = toBuffer(value);
      result.isAdministrator = buf.includes(Buffer.from([0x01]));
    }
  }

  return result;
}
