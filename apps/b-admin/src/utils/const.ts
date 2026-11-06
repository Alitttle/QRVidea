// 状态值与标签的映射
export const statusLabelMap = {
  '-1': '已删除',
  '5': '上传中',
  '6': '同步中',
  '7': '同步失败',
  '10': '待处理',
  '20': '转码中',
  '40': '转码失败',
  '41': '源文件不合规格',
  '50': '待审核',
  '51': '审核不通过',
  '52': '审核中',
  '53': '已禁播',
  '60': '已发布',
  '61': '已发布'
} as const satisfies Record<number, string>;

// TOKEN KEY
export const TOKEN_KEY = 'x-auth-token';

// COOKIE KEY
export const COOKIE_KEY = 'x-auth-cookie';

/** 访客超级二维码（Custom Page）新建页的草稿页面 id（与路由无关，保存在 localStorage） */
export const CUSTOM_PAGE_GUEST_LOCAL_DRAFT_PAGE_ID_KEY =
  'cuplayer-custom-page-guest-draft-page-id';

/** 访客未登录时的本地草稿（GrapesJS project data），用于免登录预览 */
export const CUSTOM_PAGE_GUEST_LOCAL_PROJECT_KEY =
  'cuplayer-custom-page-guest-local-project-v1';

export const defaultAvatar = '/images/default-avatar.svg';
