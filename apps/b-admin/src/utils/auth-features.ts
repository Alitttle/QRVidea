import { useDeployInfoStore } from '@/store/deploy-info';

/** LLM 能力开关：私有化部署默认关闭，除非后端 deploy-info 明确允许 */
export function isLlmEnabled(): boolean {
  const deployInfo = useDeployInfoStore();
  if (deployInfo.loaded) {
    return deployInfo.info.llmEnabled !== false;
  }
  const mode = String(import.meta.env.VITE_DEPLOY_MODE || '').toLowerCase();
  return mode !== 'private';
}
