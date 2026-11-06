import type { MaterialUploadCredential } from '@/types/material';

/** 是否为私有化 RustFS 素材凭证（勿走腾讯云 COS SDK） */
export function isRustfsMaterialUploadCredential(
  credential: Pick<MaterialUploadCredential, 'provider'> | null | undefined
): boolean {
  return credential?.provider === 'rustfs';
}

/** 校验素材上传凭证：云端 STS 或私有化 RustFS */
export function isValidMaterialUploadCredential(
  credential: unknown
): credential is MaterialUploadCredential {
  if (!credential || typeof credential !== 'object') {
    return false;
  }

  const c = credential as MaterialUploadCredential;
  if (isRustfsMaterialUploadCredential(c)) {
    return Boolean(c.bucket && c.dir && c.endpoint && c.postPolicy?.url &&
      c.postPolicy.fields?.policy && c.postPolicy.fields['x-amz-signature']);
  }
  if (!(c.accessKeyId && c.accessKeySecret && c.bucket &&
    (c.region || c.endpoint) && c.dir)) return false;

  // 腾讯云 COS STS
  return Boolean(c.securityToken);
}
