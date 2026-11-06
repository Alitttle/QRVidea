import { buildPrivateEncodeAffinity } from './private-encode-affinity';

describe('buildPrivateEncodeAffinity', () => {
  it('requires excluding eklet and virtual-kubelet labels', () => {
    const affinity = buildPrivateEncodeAffinity();
    const exprs =
      affinity.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution
        ?.nodeSelectorTerms?.[0]?.matchExpressions ?? [];

    expect(exprs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: 'node.kubernetes.io/instance-type',
          operator: 'NotIn',
          values: ['eklet'],
        }),
        expect.objectContaining({
          key: 'eks.tke.cloud.tencent.com/eklet',
          operator: 'NotIn',
          values: ['true', '1'],
        }),
        expect.objectContaining({
          key: 'type',
          operator: 'NotIn',
          values: ['virtual-kubelet'],
        }),
      ]),
    );
  });
});
