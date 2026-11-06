/**
 * 超级二维码编辑器的“离开确认”守卫。
 * 左侧菜单点击会先走这里再 router.push，避免未确认就发生跳转。
 */

export type LeaveGuardHandler = () => Promise<boolean>;

let leaveGuardHandler: LeaveGuardHandler | null = null;

// 标记：当前这一次导航已在外部（左侧菜单）完成离开确认（包括“保存并离开”或“直接离开”），
// 路由全局 beforeEach 不需要再次弹窗。
let customPageLeaveConfirmedOnce = false;

export function setCustomPageLeaveGuard(
  handler: LeaveGuardHandler | null
): void {
  leaveGuardHandler = handler;
}

export function getCustomPageLeaveGuard(): LeaveGuardHandler | null {
  return leaveGuardHandler;
}

/** 由外层导航（如左侧菜单）在成功通过离开确认后调用，标记下一次路由离开无需再确认 */
export function markCustomPageLeaveConfirmedOnce(): void {
  customPageLeaveConfirmedOnce = true;
}

/** 供路由守卫读取并消费标记：返回 true 表示本次已在外层确认过，读取后会自动重置为 false */
export function consumeCustomPageLeaveConfirmedOnce(): boolean {
  const value = customPageLeaveConfirmedOnce;
  customPageLeaveConfirmedOnce = false;
  return value;
}

/** 当前路径是否为超级二维码编辑页（create/edit） */
export function isCustomPageEditorPath(path: string): boolean {
  return /\/custom-page\/(create|edit)/.test(path);
}
