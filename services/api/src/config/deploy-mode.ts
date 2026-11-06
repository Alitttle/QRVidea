import type { DeployMode } from './interface';

/**
 * 解析部署模式（与 NODE_ENV 正交）。
 * 优先 DEPLOY_MODE，其次 deployMode 环境变量；默认 cloud。
 */
export function resolveDeployMode(
  env: NodeJS.ProcessEnv = process.env,
): DeployMode {
  const raw = (env.DEPLOY_MODE || env.deployMode || 'cloud')
    .trim()
    .toLowerCase();
  return raw === 'private' ? 'private' : 'cloud';
}

export function isPrivateDeploy(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveDeployMode(env) === 'private';
}
