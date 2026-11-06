import { createVerify } from 'crypto';
import { readFileSync } from 'fs';

export type BuyoutLicenseDoc = {
  licenseId?: string;
  product?: string;
  type?: string;
  customer?: string;
  issuedAt?: string;
  maintenanceExpiresAt?: string;
  [key: string]: unknown;
};

export type VerifyBuyoutLicenseInput = {
  licensePath: string;
  licenseSigPath: string;
  pubkeyPath: string;
};

export type VerifyBuyoutLicenseResult = {
  doc: BuyoutLicenseDoc;
};

/**
 * RSA-SHA256 验签（与 openssl dgst -sha256 -verify 对齐），并要求 type === "buyout"。
 * 不因 maintenanceExpiresAt 过期而失败。
 */
export function verifyBuyoutLicense(
  input: VerifyBuyoutLicenseInput,
): VerifyBuyoutLicenseResult {
  const { licensePath, licenseSigPath, pubkeyPath } = input;

  let licenseBytes: Buffer;
  let sigBytes: Buffer;
  let pubkeyPem: string;

  try {
    licenseBytes = readFileSync(licensePath);
  } catch {
    throw new Error(`License 文件不存在或不可读: ${licensePath}`);
  }
  try {
    sigBytes = readFileSync(licenseSigPath);
  } catch {
    throw new Error(`License 签名文件不存在或不可读: ${licenseSigPath}`);
  }
  try {
    pubkeyPem = readFileSync(pubkeyPath, 'utf8');
  } catch {
    throw new Error(`License 公钥不存在或不可读: ${pubkeyPath}`);
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(licenseBytes);
  verifier.end();

  let ok = false;
  try {
    ok = verifier.verify(pubkeyPem, sigBytes);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`License 验签失败: ${msg}`);
  }
  if (!ok) {
    throw new Error('License 验签失败：签名无效');
  }

  let doc: BuyoutLicenseDoc;
  try {
    doc = JSON.parse(licenseBytes.toString('utf8')) as BuyoutLicenseDoc;
  } catch {
    throw new Error('License JSON 解析失败');
  }

  if (doc?.type !== 'buyout') {
    throw new Error(
      `License type 必须为 buyout，当前为: ${String(doc?.type ?? '')}`,
    );
  }

  return { doc };
}
