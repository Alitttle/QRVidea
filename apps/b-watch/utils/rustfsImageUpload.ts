/**
 * 私有化 RustFS：浏览器使用有目录、大小和时效限制的 POST policy。
 * 勿走 cos-js-sdk（桶名非腾讯云 appid 格式会校验失败）。
 */

export type RustfsUploadCredential = {
  provider?: 'tencent-cos' | 'rustfs'
  dir: string
  bucket: string
  region?: string
  endpoint?: string
  domain?: string
  host?: string
  accessKeyId: string
  accessKeySecret?: string
  postPolicy?: { url: string; fields: Record<string, string> }
  cdnDomain?: string
}

export function isRustfsUploadCredential(
  credential: Pick<RustfsUploadCredential, 'provider'> | null | undefined,
): boolean {
  return credential?.provider === 'rustfs'
}

export function resolveRustfsEndpoint(credential: RustfsUploadCredential): string {
  const raw =
    credential.endpoint ||
    (credential.domain ? `http://${credential.domain}` : '') ||
    (credential.host ? `http://${credential.host}` : '')
  return raw.replace(/\/$/, '')
}

export function buildRustfsPublicUrl(
  credential: RustfsUploadCredential,
  objectKey: string,
): string {
  const base = resolveRustfsEndpoint(credential)
  if (!base) {
    throw new Error('RustFS 上传域名缺失')
  }
  const key = objectKey.replace(/^\//, '')
  return `${base}/${credential.bucket}/${key}`
}

export function makeRustfsObjectKey(
  credential: RustfsUploadCredential,
  fileName: string,
  now = Date.now(),
  rand = Math.random(),
): string {
  const ext = fileName.replace(/^.*\./, '') || 'jpg'
  const filename = `${now}_${rand.toString(36).slice(2, 10)}.${ext}`
  return `${credential.dir}${filename}`
}

export async function uploadFileToRustfs(
  file: File,
  credential: RustfsUploadCredential,
): Promise<string> {
  const endpoint = resolveRustfsEndpoint(credential)
  if (!endpoint) {
    throw new Error('RustFS 上传凭证缺少 endpoint')
  }
  const objectKey = makeRustfsObjectKey(credential, file.name)
  const grant = credential.postPolicy
  if (!grant?.url || !grant.fields?.policy || !grant.fields['x-amz-signature']) {
    throw new Error('Falta la autorización de carga. Vuelve a intentarlo.')
  }
  const body = new FormData()
  for (const [name, value] of Object.entries(grant.fields)) body.append(name, value)
  body.append('key', objectKey)
  body.append('Content-Type', file.type || 'application/octet-stream')
  body.append('file', file)
  const res = await fetch(grant.url, { method: 'POST', body })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`RustFS 上传失败 HTTP ${res.status}: ${text}`)
  }
  return buildRustfsPublicUrl(credential, objectKey)
}
