import { loadKubeConfig } from './load-kube-config';

describe('loadKubeConfig', () => {
  it('loads from file when kubeconfig path exists', () => {
    const loadFromFile = jest.fn();
    const loadFromCluster = jest.fn();
    loadKubeConfig({
      kubeConfigPath: '/tmp/fake-kubeconfig',
      existsSync: (p) => p === '/tmp/fake-kubeconfig',
      loadFromFile,
      loadFromCluster,
    });
    expect(loadFromFile).toHaveBeenCalledTimes(1);
    expect(loadFromCluster).not.toHaveBeenCalled();
  });

  it('falls back to in-cluster when no kubeconfig file exists', () => {
    const loadFromFile = jest.fn();
    const loadFromCluster = jest.fn();
    loadKubeConfig({
      kubeConfigPath: '/missing/config',
      envKubeConfig: '/also/missing',
      existsSync: () => false,
      loadFromFile,
      loadFromCluster,
    });
    expect(loadFromFile).not.toHaveBeenCalled();
    expect(loadFromCluster).toHaveBeenCalledTimes(1);
  });
});
