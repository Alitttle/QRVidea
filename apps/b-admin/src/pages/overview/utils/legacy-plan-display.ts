interface CapacityLike {
  total?: number;
  totalFormat?: string;
}

const REPLACEMENT_CHARACTER = '\uFFFD';

/**
 * Windows-1252 characters that do not map back to their original byte through
 * `charCodeAt() & 0xff`. Legacy package names can pass through either Latin-1
 * or Windows-1252 before they reach the browser.
 */
const CP1252_BYTE_BY_CHAR: Readonly<Record<string, number>> = {
  '\u20AC': 0x80,
  '\u201A': 0x82,
  '\u0192': 0x83,
  '\u201E': 0x84,
  '\u2026': 0x85,
  '\u2020': 0x86,
  '\u2021': 0x87,
  '\u02C6': 0x88,
  '\u2030': 0x89,
  '\u0160': 0x8a,
  '\u2039': 0x8b,
  '\u0152': 0x8c,
  '\u017D': 0x8e,
  '\u2018': 0x91,
  '\u2019': 0x92,
  '\u201C': 0x93,
  '\u201D': 0x94,
  '\u2022': 0x95,
  '\u2013': 0x96,
  '\u2014': 0x97,
  '\u02DC': 0x98,
  '\u2122': 0x99,
  '\u0161': 0x9a,
  '\u203A': 0x9b,
  '\u0153': 0x9c,
  '\u017E': 0x9e,
  '\u0178': 0x9f
};

function toLegacyBytes(value: string, useCp1252: boolean) {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    const code = value.charCodeAt(index);
    if (code <= 0xff) {
      bytes[index] = code;
      continue;
    }
    const mapped = useCp1252 ? CP1252_BYTE_BY_CHAR[character] : undefined;
    if (mapped == null) return null;
    bytes[index] = mapped;
  }
  return bytes;
}

function decodeLegacyUtf8(value: string, useCp1252: boolean) {
  const bytes = toLegacyBytes(value, useCp1252);
  if (!bytes) return '';
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (
      decoded !== value &&
      !looksLikeLegacyMojibake(decoded) &&
      /[\u3400-\u9fffA-Za-z]/u.test(decoded)
    ) {
      return decoded;
    }
  } catch {
    // Try the next legacy encoding before falling back to display data.
  }
  return '';
}

/**
 * Detect common UTF-8-as-Latin-1/Windows-1252 damage, including sequences where
 * one continuation byte has already been lost by the API or browser.
 */
export function looksLikeLegacyMojibake(value: string): boolean {
  if (!value) return false;
  if (/[\u0080-\u009f\uFFFD\u25A1\u25AF]/u.test(value)) return true;
  if (
    /[ÃÂÄÅÆÇÐÑâãåæçð][\u0080-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u203A\u20AC\u2122]/u.test(
      value
    )
  ) {
    return true;
  }
  return /ï»¿|â€™|â€œ|â€|â€“|â€”/u.test(value);
}

/**
 * Older private package names can arrive as UTF-8 bytes decoded as Latin-1.
 * Repair both Latin-1 and Windows-1252 mojibake so normal Chinese, Spanish and
 * English stay unchanged.
 */
export function repairLegacyUtf8(value: string): string {
  if (!value || !looksLikeLegacyMojibake(value)) return value;
  const latin1Repaired = decodeLegacyUtf8(value, false);
  if (latin1Repaired) return latin1Repaired;
  const cp1252Repaired = decodeLegacyUtf8(value, true);
  if (cp1252Repaired) return cp1252Repaired;
  return value;
}

export function normalizePlanDisplayName(
  value: string | null | undefined,
  fallback: string
): string {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  const repaired = repairLegacyUtf8(raw);
  if (
    repaired.includes(REPLACEMENT_CHARACTER) ||
    looksLikeLegacyMojibake(repaired)
  ) {
    return fallback;
  }
  return repaired;
}

export function isPrivateUnlimitedCapacity(usage?: CapacityLike | null) {
  if (!usage) return false;
  const format = String(usage.totalFormat || '');
  const amount = Number(format.replace(/,/g, '').match(/[\d.]+/)?.[0] || 0);
  if (/PB/i.test(format)) return true;
  return /TB/i.test(format) && amount >= 1024;
}
