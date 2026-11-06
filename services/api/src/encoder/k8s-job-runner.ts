import { Injectable, Logger } from '@nestjs/common';
import config from '../config';
import { K8sJobService } from '../k8s-job/k8s-job.service';
import { EncodeJobResources, JobRunner } from './job-runner.interface';

/**
 * 私有化 K8s/K3s 路径：包装 K8sJobService 创建编码 Job。
 * deployMode=private 时去掉云端 TKE 专用字段（nodeSelector / imagePullSecrets / 注解）。
 */
@Injectable()
export class K8sJobRunner implements JobRunner {
  private readonly logger = new Logger(K8sJobRunner.name);

  constructor(private readonly k8sJobService: K8sJobService) {}

  async createEncodeJob(
    env: Record<string, string>,
    resources: EncodeJobResources,
  ): Promise<void> {
    const name = env.jobName || env.sourceName;
    if (!name) {
      throw new Error('createEncodeJob requires jobName or sourceName in env');
    }
    const skipCloudScheduling = config.deployMode === 'private';
    const result = await this.k8sJobService.createJob({
      name,
      reuseKey: 'cuplayer-vod-encoder',
      skipCloudScheduling,
      containers: [
        {
          name: 'cuplayer-vod-encoder',
          image: config.encoder.image,
          env: Object.entries(env).map(([envName, value]) => ({
            name: envName,
            value,
          })),
          resources,
        },
      ],
    });
    this.logger.log({
      type: 'K8sJobRunner.createEncodeJob',
      name,
      skipCloudScheduling,
      result: Boolean(result),
    });
  }

  async deleteJob(name: string): Promise<void> {
    await this.k8sJobService.delJob(name);
  }
}
