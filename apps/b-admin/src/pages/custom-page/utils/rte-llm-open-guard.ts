/**
 * Whether the RTE「智能改写」dialog may open (optional async gate e.g. guest 登录).
 */
export async function canOpenRteLlmModifyDialog(options: {
  rteActive: boolean;
  beforeOpen?: () => Promise<boolean>;
}): Promise<boolean> {
  if (!options.rteActive) return false;
  if (options.beforeOpen && !(await options.beforeOpen())) return false;
  return true;
}
