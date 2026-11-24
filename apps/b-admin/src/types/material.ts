import type { UploadCredential } from './secure-video';

/**
 * 素材类型
 */
export type MaterialType = 'video' | 'audio' | 'image' | 'pdf';

/**
 * 素材状态
 */
export type MaterialStatus =
  | 'preuploading'
  | 'success'
  | 'error'
  | 'deleted'
  | 'cancelled';

/**
 * 上传状态
 */
export type UploadStatus =
  | 'pending'
  | 'uploading'
  | 'success'
  | 'error'
  | 'cancelled';

/**
 * 素材列表项中的标签（简要信息）
 */
export interface MaterialItemTag {
  tagId: string;
  name: string;
  color?: string;
}

/**
 * 素材项
 */
export interface MaterialItem {
  materialId: string;
  userid: string;
  type: MaterialType;
  title?: string;
  originalFilename: string;
  fileSize: number;
  fileUrl: string;
  group_id?: number;
  groupName?: string;
  videoPoolId?: string;
  mimeType?: string;
  tag?: string;
  /** 素材关联的标签列表（列表接口返回） */
  tags?: MaterialItemTag[];
  describ?: string;
  ptime?: string;
  lmodify?: string;
  status: MaterialStatus;
  resolution?: string;
  /** 素材分享链接（非视频：{观看域或自定义域名}/material/{materialId}；video 为空串） */
  shareUrl?: string;
}

/**
 * 素材分组
 *
 * 分组支持多层级（树形）结构：
 * - 顶层分组：parentId 为空（或不传）
 * - 子分组：parentId 为某个分组的 id
 */
export interface MaterialGroup {
  id: number;
  userid: string;
  name: string;
  /** 素材类型（video/audio/image/pdf），用于按素材类型隔离分组 */
  type: MaterialType;
  sortOrder: number;
  /** 父级分组ID，顶层分组时为 undefined / null */
  parentId?: number | null;
  materialCount?: number;
  /** 子分组数量（直接子分组，不含更深层） */
  childGroupCount?: number;
  ptime?: string;
  lmodify?: string;
}

/**
 * 获取素材上传凭证响应
 */
export interface MaterialUploadCredential {
  dir: string;
  bucket: string;
  region: string;
  endpoint: string;
  host: string;
  domain: string;
  cdnDomain?: string;
  accessKeyId: string;
  accessKeySecret?: string;
  postPolicy?: { url: string; fields: Record<string, string> };
  /** 腾讯云 STS 必填；RustFS 私有化无此字段 */
  securityToken?: string;
  expiration: string;
  /** 私有化为 rustfs，管理端走 S3 PUT，勿用 cos-js-sdk */
  provider?: 'tencent-cos' | 'rustfs';
  /**
   * 该素材类型的服务端大小上限（字节，R-F2）。
   * 仅请求凭证时带 `type=image|audio|pdf` 才会下发；缺失（未传 type / 后端未升级）时请回退 `MATERIAL_SIZE_LIMITS`。
   */
  maxFileSize?: number;
}

/**
 * 上传素材请求项
 */
export interface UploadMaterialItemDto {
  title: string;
  filename: string;
  size: number;
  type: 'audio' | 'image' | 'pdf';
  groupId?: number;
  tag?: string;
  describ?: string;
  fileUrl?: string;
}

/**
 * 上传素材请求
 */
export interface UploadMaterialDto {
  materials: UploadMaterialItemDto[];
}

/**
 * 上传心跳请求项
 */
export interface UploadHeartbeatItemDto {
  materialId: string;
}

// ==================== 素材替换（#23526） ====================

/** 替换上传凭证（服务端下发，前端直传 tempKey） */
export interface MaterialReplaceCredential {
  /** 素材当前 OSS object key（替换后仍是它，链接不变） */
  targetKey: string;
  /** 临时 OSS object key，覆盖成功后由服务端删除 */
  tempKey: string;
  /** 允许上传的最大字节数 */
  maxFileSize: number;
  upload: (UploadCredential & { provider: 'rustfs' }) | {
    provider?: 'tencent-cos';
    AccessKeyId: string;
    AccessKeySecret: string;
    SecurityToken: string;
    bucket: string;
    region?: string;
    endpoint: string;
    domain: string;
    cdnDomain: string;
  };
}

/** 替换成功上报 */
export interface ReplaceMaterialSuccessDto {
  tempKey: string;
  fileName: string;
  fileSize: number;
}

/** 取消替换（清理临时对象） */
export interface ReplaceMaterialCancelDto {
  tempKey: string;
}

/**
 * 上传心跳请求
 */
export interface MaterialUploadHeartbeatDto {
  materials: UploadHeartbeatItemDto[];
}

/**
 * 上传成功回调请求
 */
export interface MaterialUploadSuccessDto {
  materialId: string;
  fileUrl: string;
}

/**
 * 上传失败回调请求
 */
export interface MaterialUploadFailDto {
  materialId: string;
  failReason?: string;
}

/**
 * 取消上传请求
 */
export interface MaterialCancelUploadDto {
  materialIdList: string[];
}

/**
 * 获取素材列表参数
 */
export interface GetMaterialListParams {
  type?: MaterialType;
  groupId?: number;
  keyword?: string;
  page?: number;
  pageSize?: number;
  /** 是否需要验证素材地址，Y-需要（默认），N-不需要。超级二维码选择素材时传 N */
  needValidateUrl?: 'Y' | 'N';
  status?: string;
}

/**
 * 获取素材分组列表参数
 */
export interface GetMaterialGroupListParams {
  /** 素材类型（可选，用于统计每个分组下对应类型素材数量） */
  type?: MaterialType;
  /** 父级分组ID（可选，不传则只返回顶层分组列表） */
  parentId?: number;
  /** 素材状态（可选，用于统计分组下对应状态的素材数量） */
  status?: string;
}

/**
 * 获取素材列表响应
 */
export interface GetMaterialListRes {
  list: MaterialItem[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 更新素材信息请求
 */
export interface UpdateMaterialDto {
  title?: string;
  tag?: string;
  describ?: string;
}

/**
 * 批量删除素材请求
 */
export interface BatchDeleteMaterialDto {
  materialIds: string[];
  /** 素材被专栏学习资料引用时，需显式传 true 才执行软删（否则服务端拦截并返回引用列表） */
  force?: boolean;
}

/**
 * 引用该素材的专栏（素材删除被专栏学习资料拦截时返回，PQYO-23574 §4.3.3 / D11）
 */
export interface MaterialReferencedColumn {
  materialId: string;
  columnId: number;
  columnName: string;
}

/**
 * 素材删除接口的原始响应体。
 *
 * 默认请求插件会在 `success=false` 时抛出仅含 code/message 的 RequestError，
 * 错误体（`data.referenced`）会被剥离；需要读取引用列表的调用方改用
 * `batchDeleteMaterialRawApi`（`useStatusCode:false`）拿本结构自行判断。
 */
export interface BatchDeleteMaterialRawResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: { referenced?: MaterialReferencedColumn[] } | null;
}

/**
 * 创建分组请求
 */
export interface CreateMaterialGroupDto {
  name: string;
  sortOrder?: number;
  /** 父级分组ID，不传或为空表示顶层分组 */
  parentId?: number;
  /** 素材类型，顶层分组必填，子分组可不传（后端自动继承父分组类型） */
  type?: MaterialType;
}

/**
 * 更新分组请求
 */
export interface UpdateMaterialGroupDto {
  name: string;
  sortOrder?: number;
}

/**
 * 移动素材到分组请求
 */
export interface MoveMaterialToGroupDto {
  materialIds: string[];
  groupId: number;
}

// ==================== 素材标签（独立于素材的 tag 字段） ====================

/**
 * 素材标签
 */
export interface MaterialTag {
  tagId: string;
  userid: string;
  name: string;
  color?: string;
  ptime?: string;
  lmodify?: string;
  materialCount?: number;
}

/**
 * 获取素材标签列表参数
 */
export interface GetMaterialTagListParams {
  page?: number;
  pageSize?: number;
  name?: string;
  includeMaterialCount?: 'Y' | 'N';
}

/**
 * 素材标签列表响应
 */
export interface MaterialTagListRes {
  page: number;
  pageSize: number;
  totalItems: number;
  contents: MaterialTag[];
}

/**
 * 创建素材标签请求
 */
export interface CreateMaterialTagDto {
  name: string;
  color?: string;
}

/**
 * 更新素材标签请求
 */
export interface UpdateMaterialTagDto {
  name?: string;
  color?: string;
}

/**
 * 给素材打标签请求
 */
export interface AddTagsToMaterialDto {
  materialId: string;
  tagIds: string[];
}

/**
 * 移除素材的标签请求
 */
export interface RemoveTagsFromMaterialDto {
  materialId: string;
  tagIds: string[];
}

/**
 * 批量给素材打同一标签请求
 */
export interface BatchAddTagToMaterialsDto {
  materialIds: string[];
  tagId: string;
}

/**
 * 批量移除素材的同一标签请求
 */
export interface BatchRemoveTagFromMaterialsDto {
  materialIds: string[];
  tagId: string;
}

/**
 * 根据标签获取素材列表参数
 */
export interface GetMaterialsByTagParams {
  tagId: string;
  page?: number;
  pageSize?: number;
}

/**
 * 根据标签获取素材列表响应
 */
export interface GetMaterialsByTagRes {
  list: MaterialItem[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 前端上传项状态管理
 */
export interface UploadItem {
  id: string;
  file: File;
  materialId?: string;
  title: string;
  filename: string;
  size: number;
  type: 'audio' | 'image' | 'pdf';
  groupId?: number;
  tag?: string;
  describ?: string;
  status: UploadStatus;
  progress: number;
  errorMessage?: string;
  heartbeatTimer?: ReturnType<typeof setInterval>;
  /** 本地预览地址（仅图片使用） */
  previewUrl?: string;
  /**
   * OSS 上传上下文（用于取消上传）
   */
  ossClient?: unknown;
  ossCheckpoint?: unknown;
}

/**
 * 素材文件大小限制 (字节)
 *
 * **仅作兜底**：上限的唯一真源在服务端（`polyv-cuplayer-node` 的 `resolveMaterialMaxFileSize`）。
 * 上传凭证 / 替换凭证响应里的 `maxFileSize` 存在时必须优先用它，本表只在服务端未下发时回退
 * （后端未升级、请求未带 type）。两边值当前一致，但以后只改服务端，不要在这里单独改。
 */
export const MATERIAL_SIZE_LIMITS = {
  image: 50 * 1024 * 1024, // 50MB
  audio: 200 * 1024 * 1024, // 200MB
  pdf: 100 * 1024 * 1024 // 100MB
};

/**
 * 素材文件类型映射
 */
export const MATERIAL_ACCEPT_TYPES = {
  image: '.jpg,.jpeg,.png,.gif,.webp',
  audio: '.mp3,.wav,.aac,.m4a,.ogg,.flac',
  pdf: '.pdf'
};

/**
 * 根据文件获取素材类型
 */
export function getMaterialTypeFromFile(
  file: File
): 'audio' | 'image' | 'pdf' | null {
  const mimeType = file.type.toLowerCase();

  if (mimeType.startsWith('image/')) {
    return 'image';
  }
  if (mimeType.startsWith('audio/')) {
    return 'audio';
  }
  if (mimeType === 'application/pdf') {
    return 'pdf';
  }

  // 根据扩展名判断
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext) {
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
      return 'image';
    }
    if (['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac'].includes(ext)) {
      return 'audio';
    }
    if (ext === 'pdf') {
      return 'pdf';
    }
  }

  return null;
}
