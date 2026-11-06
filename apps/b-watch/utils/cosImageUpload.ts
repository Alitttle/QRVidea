export type CosUploadCredential = {
  provider?: 'tencent-cos' | 'rustfs'
  dir: string
  bucket: string
  endpoint?: string
  region?: string
  domain?: string
  host?: string
  cdnDomain?: string
  accessKeyId: string
  accessKeySecret?: string
  postPolicy?: { url: string; fields: Record<string, string> }
  securityToken?: string
}

export type CosClientOptions = {
  SecretId: string
  SecretKey: string
  SecurityToken?: string
}

/** cos-js-sdk 回调 err 未必是标准 Error（缺 name），故放宽类型 */
export type CosPutError = Error | { message?: string } | null

export type CosPutClient = {
  putObject: (
    params: {
      Bucket: string
      Region: string
      Key: string
      Body: File | Blob
    },
    cb: (err: CosPutError) => void,
  ) => void
}

export function toUploadError(err: CosPutError): Error {
  if (!err) {
    return new Error('upload failed')
  }
  if (err instanceof Error) {
    return err
  }
  return new Error(err.message || 'upload failed')
}

export function getCosRegion(credential: CosUploadCredential): string {
  return credential.region || credential.endpoint || ''
}

export function buildCosPublicUrl(
  credential: CosUploadCredential,
  objectKey: string,
): string {
  // 私有化 RustFS：path-style 公网 URL（与 cuplayer-admin cos-client 对齐）
  if (credential.provider === 'rustfs') {
    const base = (
      credential.endpoint ||
      (credential.domain ? `http://${credential.domain}` : '') ||
      (credential.host ? `http://${credential.host}` : '')
    ).replace(/\/$/, '')
    if (!base) {
      throw new Error('上传域名缺失')
    }
    const key = objectKey.replace(/^\//, '')
    return `${base}/${credential.bucket}/${key}`
  }

  const rawDomain = credential.cdnDomain || credential.domain || ''
  const domain = String(rawDomain)
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
  if (!domain) {
    throw new Error('上传域名缺失')
  }
  return `https://${domain}/${objectKey}`
}

export function makeCosObjectKey(
  credential: CosUploadCredential,
  fileName: string,
  now = Date.now(),
  rand = Math.random(),
): string {
  const ext = fileName.replace(/^.*\./, '') || 'jpg'
  const filename = `${now}_${rand.toString(36).slice(2, 10)}.${ext}`
  return `${credential.dir}${filename}`
}

export function uploadFileToCos(
  file: { name: string },
  credential: CosUploadCredential,
  createClient: (opts: CosClientOptions) => CosPutClient,
): Promise<string> {
  const region = getCosRegion(credential)
  if (!region) {
    return Promise.reject(new Error('上传凭证缺少 region'))
  }
  if (!credential.accessKeySecret) {
    return Promise.reject(new Error('Falta la clave temporal de carga'))
  }
  const client = createClient({
    SecretId: credential.accessKeyId,
    SecretKey: credential.accessKeySecret,
    SecurityToken: credential.securityToken,
  })
  const objectKey = makeCosObjectKey(credential, file.name)
  return new Promise((resolve, reject) => {
    client.putObject(
      {
        Bucket: credential.bucket,
        Region: region,
        Key: objectKey,
        Body: file as File,
      },
      (err) => {
        if (err) reject(toUploadError(err))
        else resolve(buildCosPublicUrl(credential, objectKey))
      },
    )
  })
}
