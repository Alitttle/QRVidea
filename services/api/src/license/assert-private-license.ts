import { resolveDeployMode } from '../config/deploy-mode';
import { resolveLicensePaths } from './license-paths';
import { verifyBuyoutLicense } from './verify-buyout-license';

/**
 * DEPLOY_MODE=private 时启动前硬验签；失败抛错（由调用方 exit 1）。
 * 云端模式直接返回。无任何 skip 环境变量。
 */
export function assertPrivateLicense(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (resolveDeployMode(env) !== 'private') {
    return;
  }

  const paths = resolveLicensePaths(env);
  const { doc } = verifyBuyoutLicense(paths);
  const licenseId = doc.licenseId ? String(doc.licenseId) : '(unknown)';

  console.error(
    `[license] 验签通过（buyout；不检查维护期） licenseId=${licenseId}`,
  );
}

/** 供 main/worker bootstrap 使用：失败则 process.exit(1) */
export function assertPrivateLicenseOrExit(
  env: NodeJS.ProcessEnv = process.env,
): void {
  try {
    assertPrivateLicense(env);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    console.error(`[license] ERROR: ${msg}`);
    process.exit(1);
  }
}
