/** 镜像内烘焙的公钥路径；不可被环境变量覆盖 */
export const BAKED_LICENSE_PUBKEY_PATH =
  '/etc/vod-private/keys/license-public.pem';

export const DEFAULT_LICENSE_PATH = '/etc/vod-private/license.json';
export const DEFAULT_LICENSE_SIG_PATH = '/etc/vod-private/license.sig';

export function resolveLicensePaths(env: NodeJS.ProcessEnv = process.env): {
  licensePath: string;
  licenseSigPath: string;
  pubkeyPath: string;
} {
  return {
    licensePath: env.LICENSE_PATH?.trim() || DEFAULT_LICENSE_PATH,
    licenseSigPath: env.LICENSE_SIG_PATH?.trim() || DEFAULT_LICENSE_SIG_PATH,
    pubkeyPath: BAKED_LICENSE_PUBKEY_PATH,
  };
}
