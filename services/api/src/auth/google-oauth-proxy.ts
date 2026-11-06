import type { Agent } from 'http';
import config, { env } from '../config';

/**
 * Loads https-proxy-agent only for NODE_ENV=local (ESM package; avoid CJS require in prod/test).
 */
export async function createLocalHttpsProxyAgent(
  nodeEnv: string = env,
  proxyUrl: string | undefined = config.HTTPS_PROXY,
): Promise<Agent | null> {
  if (nodeEnv !== 'local' || !proxyUrl) {
    return null;
  }

  const { HttpsProxyAgent } = await import('https-proxy-agent');
  return new HttpsProxyAgent(proxyUrl);
}
