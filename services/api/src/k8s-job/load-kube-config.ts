import * as fs from 'fs';
import * as path from 'path';
import * as k8s from '@kubernetes/client-node';

/**
 * 优先显式 kubeconfig 文件；不存在则用 in-cluster（ServiceAccount）。
 * 私有化 Pod 内通常没有 /data/.../.kube/config。
 */
export function loadKubeConfig(options: {
  kubeConfigPath?: string;
  envKubeConfig?: string;
  fallbackRelativePath?: string;
  existsSync?: (p: string) => boolean;
  loadFromFile?: (kc: k8s.KubeConfig, file: string) => void;
  loadFromCluster?: (kc: k8s.KubeConfig) => void;
}): k8s.KubeConfig {
  const existsSync = options.existsSync ?? fs.existsSync;
  const loadFromFile =
    options.loadFromFile ?? ((kc, file) => kc.loadFromFile(file));
  const loadFromCluster =
    options.loadFromCluster ?? ((kc) => kc.loadFromCluster());

  const candidates = [
    options.kubeConfigPath,
    options.envKubeConfig,
    options.fallbackRelativePath ?? path.join(__dirname, '../../.kube/config'),
  ].filter((p): p is string => Boolean(p && p.trim()));

  const kc = new k8s.KubeConfig();
  for (const file of candidates) {
    if (existsSync(file)) {
      loadFromFile(kc, file);
      return kc;
    }
  }
  loadFromCluster(kc);
  return kc;
}
