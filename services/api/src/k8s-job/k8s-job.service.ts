import { Injectable, Logger } from '@nestjs/common';
import * as k8s from '@kubernetes/client-node';
import { V1PodSpec } from '@kubernetes/client-node';
import config from '../config';
import { loadKubeConfig } from './load-kube-config';
import { buildPrivateEncodeAffinity } from './private-encode-affinity';

@Injectable()
export class K8sJobService {
  private readonly logger = new Logger(K8sJobService.name);
  private readonly k8sApi: k8s.BatchV1Api | null;
  private readonly namespace: string;

  constructor() {
    this.namespace = config.encoder.namespace;
    this.k8sApi = this.createApiClient();
  }

  private createApiClient(): k8s.BatchV1Api | null {
    if (!config.encoder.enabled) {
      return null;
    }
    try {
      const kc = loadKubeConfig({
        kubeConfigPath: config.encoder.kubeConfigPath,
        envKubeConfig: process.env.KUBECONFIG,
      });
      return kc.makeApiClient(k8s.BatchV1Api);
    } catch (error) {
      this.logger.error('Failed to load kubeconfig', error);
      return null;
    }
  }

  async createJob(options: {
    containers: V1PodSpec['containers'];
    name: string;
    reuseKey: string;
    /**
     * 私有化 K8s/K3s：跳过云端 TKE 专用调度字段
     * （nodeSelector / imagePullSecrets / eks.tke 注解）
     */
    skipCloudScheduling?: boolean;
  }) {
    if (!this.k8sApi) {
      throw new Error('K8s client is not configured');
    }
    const { containers, name, skipCloudScheduling = false } = options;
    const finalContainers = containers.map((container) => ({
      ...container,
      imagePullPolicy: container.imagePullPolicy || 'IfNotPresent',
    }));

    const podSpec: V1PodSpec = {
      containers: finalContainers,
      restartPolicy: 'OnFailure',
    };

    if (!skipCloudScheduling) {
      podSpec.nodeSelector = { kingsway: 'job' };
      podSpec.imagePullSecrets = [{ name: 'pullimage' }];
    } else {
      // 私有化：不 cordon 共享集群；用亲和性让编码 Job 只落普通节点
      podSpec.affinity = buildPrivateEncodeAffinity();
    }

    const templateMetadata = skipCloudScheduling
      ? undefined
      : {
          annotations: {
            'eks.tke.cloud.tencent.com/use-image-cache': 'auto',
          },
        };

    return this.k8sApi.createNamespacedJob(this.namespace, {
      apiVersion: 'batch/v1',
      kind: 'Job',
      metadata: { name },
      spec: {
        template: {
          spec: podSpec,
          ...(templateMetadata ? { metadata: templateMetadata } : {}),
        },
        backoffLimit: 6,
      },
    });
  }

  async delJob(name: string) {
    if (!this.k8sApi) {
      return;
    }
    try {
      await this.k8sApi.deleteNamespacedJob(
        name,
        this.namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        'Foreground',
      );
    } catch (error) {
      this.logger.warn(`delete job failed: ${name}`, error);
    }
  }
}
