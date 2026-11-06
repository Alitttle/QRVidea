export interface EncodeJobResources {
  requests: { cpu: string; memory: string };
  limits: { cpu: string; memory: string };
}

/**
 * 私有化编码任务执行器抽象。
 * K8s 路径：K8sJobRunner；Compose 路径由常驻 encoder-worker 消费队列（不实现本接口）。
 */
export interface JobRunner {
  createEncodeJob(
    env: Record<string, string>,
    resources: EncodeJobResources,
  ): Promise<void>;

  deleteJob?(name: string): Promise<void>;
}

export const JOB_RUNNER = Symbol('JOB_RUNNER');
