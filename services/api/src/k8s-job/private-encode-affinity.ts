import { V1Affinity } from '@kubernetes/client-node';

/**
 * 私有化编码 Job：要求调度到「非弹性」节点。
 *
 * - 无 eklet / virtual-kubelet 的集群（裸机、K3s、纯普通节点）：所有节点都满足，行为与不加亲和性相同。
 * - 有弹性节点的共享 TKE：避开无法 ctr import 离线镜像的 eklet，不依赖 cordon。
 */
export function buildPrivateEncodeAffinity(): V1Affinity {
  return {
    nodeAffinity: {
      requiredDuringSchedulingIgnoredDuringExecution: {
        nodeSelectorTerms: [
          {
            matchExpressions: [
              {
                key: 'node.kubernetes.io/instance-type',
                operator: 'NotIn',
                values: ['eklet'],
              },
              {
                key: 'eks.tke.cloud.tencent.com/eklet',
                operator: 'NotIn',
                values: ['true', '1'],
              },
              {
                key: 'type',
                operator: 'NotIn',
                values: ['virtual-kubelet'],
              },
            ],
          },
        ],
      },
    },
  };
}
