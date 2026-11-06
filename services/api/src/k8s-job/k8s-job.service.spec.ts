import { K8sJobService } from './k8s-job.service';

jest.mock('@kubernetes/client-node', () => ({
  KubeConfig: jest.fn().mockImplementation(() => ({
    loadFromFile: jest.fn(),
    makeApiClient: jest.fn().mockReturnValue({
      createNamespacedJob: jest.fn().mockResolvedValue({ body: { ok: true } }),
      deleteNamespacedJob: jest.fn().mockResolvedValue({}),
    }),
  })),
}));

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    encoder: {
      enabled: true,
      namespace: 'test-ns',
      kubeConfigPath: '/tmp/fake-kubeconfig',
    },
  },
}));

describe('K8sJobService.createJob', () => {
  it('includes cloud TKE fields by default', async () => {
    const service = new K8sJobService();
    const api = (service as any).k8sApi;
    await service.createJob({
      name: 'job-1',
      reuseKey: 'cuplayer-vod-encoder',
      containers: [{ name: 'c', image: 'img' }],
    });
    const payload = api.createNamespacedJob.mock.calls[0][1];
    expect(payload.spec.template.spec.nodeSelector).toEqual({
      kingsway: 'job',
    });
    expect(payload.spec.template.spec.imagePullSecrets).toEqual([
      { name: 'pullimage' },
    ]);
    expect(payload.spec.template.metadata.annotations).toEqual({
      'eks.tke.cloud.tencent.com/use-image-cache': 'auto',
    });
  });

  it('omits cloud TKE fields when skipCloudScheduling=true', async () => {
    const service = new K8sJobService();
    const api = (service as any).k8sApi;
    await service.createJob({
      name: 'job-2',
      reuseKey: 'cuplayer-vod-encoder',
      skipCloudScheduling: true,
      containers: [{ name: 'c', image: 'img' }],
    });
    const payload = api.createNamespacedJob.mock.calls[0][1];
    expect(payload.spec.template.spec.nodeSelector).toBeUndefined();
    expect(payload.spec.template.spec.imagePullSecrets).toBeUndefined();
    expect(payload.spec.template.metadata).toBeUndefined();
  });
});
