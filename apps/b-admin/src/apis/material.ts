import { request } from '@/request/index';
import type {
  MaterialItem,
  MaterialGroup,
  MaterialTag,
  MaterialUploadCredential,
  UploadMaterialDto,
  MaterialUploadHeartbeatDto,
  MaterialUploadSuccessDto,
  MaterialUploadFailDto,
  MaterialCancelUploadDto,
  GetMaterialListParams,
  GetMaterialListRes,
  UpdateMaterialDto,
  BatchDeleteMaterialDto,
  CreateMaterialGroupDto,
  UpdateMaterialGroupDto,
  MoveMaterialToGroupDto,
  GetMaterialGroupListParams,
  GetMaterialTagListParams,
  MaterialTagListRes,
  CreateMaterialTagDto,
  UpdateMaterialTagDto,
  AddTagsToMaterialDto,
  RemoveTagsFromMaterialDto,
  BatchAddTagToMaterialsDto,
  BatchRemoveTagFromMaterialsDto,
  GetMaterialsByTagParams,
  GetMaterialsByTagRes,
  MaterialReplaceCredential,
  ReplaceMaterialSuccessDto,
  ReplaceMaterialCancelDto,
  BatchDeleteMaterialRawResponse
} from '@/types/material';

/** 拉取 STS 时是否在上传目录中包含日期分段，与后端 `GetMeterialCredentialQueryDto` 一致 */
export type GetMaterialCredentialQuery = {
  hasDate?: 'Y' | 'N';
  /**
   * 素材类型（R-F2，可选）：image | audio | pdf。
   * 传了服务端会在凭证响应里额外下发 `maxFileSize`（与上传/替换同一真源）；
   * 不传时响应形状不变。
   */
  type?: 'image' | 'audio' | 'pdf';
};

// ==================== 上传流程接口 ====================

/**
 * 获取素材上传凭证
 * @param query 可选；自定义页等需稳定 OSS 路径的场景传 `{ hasDate: 'N' }`；
 *              素材上传弹窗传 `{ type }` 以拿到服务端下发的大小上限（R-F2）
 */
export const getMaterialCredentialApi = async (
  query?: GetMaterialCredentialQuery
) => {
  return await request.get<
    MaterialUploadCredential,
    GetMaterialCredentialQuery | undefined
  >('/cos/get-meterial-credential', query);
};

/**
 * 开始上传（创建上传任务）
 * @param data 上传素材信息
 * @returns 素材ID数组
 */
export const uploadMaterialApi = async (data: UploadMaterialDto) => {
  return await request.post<string[], UploadMaterialDto>(
    '/material/upload',
    data
  );
};

/**
 * 上传心跳
 * @param data 心跳数据
 */
export const materialUploadHeartbeatApi = async (
  data: MaterialUploadHeartbeatDto
) => {
  return await request.post<null, MaterialUploadHeartbeatDto>(
    '/material/upload-heartbeat',
    data
  );
};

/**
 * 上传成功回调
 * @param data 成功回调数据
 */
export const materialUploadSuccessApi = async (
  data: MaterialUploadSuccessDto
) => {
  return await request.post<null, MaterialUploadSuccessDto>(
    '/material/upload-success',
    data
  );
};

/**
 * 上传失败回调
 * @param data 失败回调数据
 */
export const materialUploadFailApi = async (data: MaterialUploadFailDto) => {
  return await request.post<null, MaterialUploadFailDto>(
    '/material/upload-fail',
    data
  );
};

/**
 * 取消上传
 * @param data 取消上传数据
 */
export const cancelMaterialUploadApi = async (
  data: MaterialCancelUploadDto
) => {
  return await request.post<null, MaterialCancelUploadDto>(
    '/material/cancel-upload',
    data
  );
};

// ==================== 素材列表接口 ====================

/**
 * 获取素材列表
 * @param params 查询参数
 */
export const getMaterialListApi = async (params: GetMaterialListParams) => {
  return await request.get<GetMaterialListRes, GetMaterialListParams>(
    '/material/list',
    params
  );
};

/**
 * 获取素材详情
 * @param materialId 素材ID
 */
export const getMaterialDetailApi = async (materialId: string) => {
  return await request.get<MaterialItem, undefined>(
    `/material/${materialId}`,
    undefined
  );
};

/**
 * 更新素材信息
 * @param materialId 素材ID
 * @param data 更新数据
 */
export const updateMaterialApi = async (
  materialId: string,
  data: UpdateMaterialDto
) => {
  return await request.put<null, UpdateMaterialDto>(
    `/material/${materialId}`,
    data
  );
};

/**
 * 批量删除素材
 * @param data 删除数据
 */
export const batchDeleteMaterialApi = async (data: BatchDeleteMaterialDto) => {
  return await request.post<null, BatchDeleteMaterialDto>(
    '/material/batch-delete',
    data
  );
};

/**
 * 批量删除素材（返回原始响应体，PQYO-23574 §5.4 / D11）。
 *
 * 用途：服务端在被专栏学习资料引用时会返回 `success=false` + `data.referenced`，
 * 但统一状态码插件会把错误体剥离成仅含 code/message 的 RequestError →
 * 用 `useStatusCode:false` 跳过该插件，由调用方读取 `data.referenced` 弹确认弹层。
 * 成功 / 非引用失败都不会 reject，网络异常仍会 reject。
 */
export const batchDeleteMaterialRawApi = async (
  data: BatchDeleteMaterialDto
) => {
  return await request.post<
    BatchDeleteMaterialRawResponse,
    BatchDeleteMaterialDto
  >('/material/batch-delete', data, { useStatusCode: false });
};

// ==================== 分组管理接口 ====================

/**
 * 创建分组
 * @param data 分组数据
 */
export const createMaterialGroupApi = async (data: CreateMaterialGroupDto) => {
  return await request.post<MaterialGroup, CreateMaterialGroupDto>(
    '/material/group',
    data
  );
};

/**
 * 获取分组列表
 */
export const getMaterialGroupListApi = async (
  params: GetMaterialGroupListParams
) => {
  return await request.get<MaterialGroup[], GetMaterialGroupListParams>(
    '/material/group/list',
    params
  );
};

/**
 * 更新分组
 * @param groupId 分组ID
 * @param data 更新数据
 */
export const updateMaterialGroupApi = async (
  groupId: number,
  data: UpdateMaterialGroupDto
) => {
  return await request.put<null, UpdateMaterialGroupDto>(
    `/material/group/${groupId}`,
    data
  );
};

/**
 * 删除分组
 * @param groupId 分组ID
 */
export const deleteMaterialGroupApi = async (groupId: number) => {
  return await request.delete<null, undefined>(
    `/material/group/${groupId}`,
    undefined
  );
};

/**
 * 移动素材到分组
 * @param data 移动数据
 */
export const moveMaterialToGroupApi = async (data: MoveMaterialToGroupDto) => {
  return await request.post<null, MoveMaterialToGroupDto>(
    '/material/move',
    data
  );
};

// ==================== 素材标签接口 ====================

/**
 * 创建素材标签
 */
export const createMaterialTagApi = async (data: CreateMaterialTagDto) => {
  return await request.post<MaterialTag, CreateMaterialTagDto>(
    '/material/tag',
    data
  );
};

/**
 * 更新素材标签
 */
export const updateMaterialTagApi = async (
  tagId: string,
  data: UpdateMaterialTagDto
) => {
  return await request.put<MaterialTag, UpdateMaterialTagDto>(
    `/material/tag/${tagId}`,
    data
  );
};

/**
 * 删除素材标签
 */
export const deleteMaterialTagApi = async (tagId: string) => {
  return await request.delete<null, undefined>(
    `/material/tag/${tagId}`,
    undefined
  );
};

/**
 * 获取素材标签列表
 */
export const getMaterialTagListApi = async (
  params: GetMaterialTagListParams
) => {
  return await request.get<MaterialTagListRes, GetMaterialTagListParams>(
    '/material/tag/list',
    params
  );
};

/**
 * 获取素材标签详情
 */
export const getMaterialTagApi = async (tagId: string) => {
  return await request.get<MaterialTag, undefined>(
    `/material/tag/${tagId}`,
    undefined
  );
};

/**
 * 给素材打标签
 */
export const addTagsToMaterialApi = async (data: AddTagsToMaterialDto) => {
  return await request.post<{ addedCount: number }, AddTagsToMaterialDto>(
    '/material/tag/add-to-material',
    data
  );
};

/**
 * 移除素材的标签
 */
export const removeTagsFromMaterialApi = async (
  data: RemoveTagsFromMaterialDto
) => {
  return await request.post<
    { removedCount: number },
    RemoveTagsFromMaterialDto
  >('/material/tag/remove-from-material', data);
};

/**
 * 获取素材的标签列表
 */
export const getMaterialTagsApi = async (materialId: string) => {
  return await request.get<MaterialTag[], undefined>(
    `/material/${materialId}/tags`,
    undefined
  );
};

/**
 * 根据标签获取素材列表
 */
export const getMaterialsByTagApi = async (params: GetMaterialsByTagParams) => {
  return await request.get<GetMaterialsByTagRes, GetMaterialsByTagParams>(
    '/material/tag/materials-by-tag',
    params
  );
};

/**
 * 批量移除素材的同一标签
 */
export const batchRemoveTagFromMaterialsApi = async (
  data: BatchRemoveTagFromMaterialsDto
) => {
  return await request.post<
    { successCount: number },
    BatchRemoveTagFromMaterialsDto
  >('/material/tag/batch-remove-from-materials', data);
};

// ==================== 素材替换接口（#23526） ====================

/**
 * 获取素材替换上传凭证（先传临时 key，鉴黄通过后再覆盖原 key）
 * @param materialId 素材ID
 */
export const getMaterialReplaceApi = async (materialId: string) => {
  return await request.post<MaterialReplaceCredential, undefined>(
    `/material/${materialId}/replace`,
    undefined
  );
};

/**
 * 替换成功上报（服务端覆盖原 OSS key、刷新 CDN、写审计）
 * @param materialId 素材ID
 * @param data 临时对象 key + 新文件名/大小
 */
export const replaceMaterialSuccessApi = async (
  materialId: string,
  data: ReplaceMaterialSuccessDto
) => {
  return await request.post<null, ReplaceMaterialSuccessDto>(
    `/material/${materialId}/replace-success`,
    data
  );
};

/**
 * 取消替换（清理已直传的临时对象）
 * @param materialId 素材ID
 * @param data 临时对象 key
 */
export const replaceMaterialCancelApi = async (
  materialId: string,
  data: ReplaceMaterialCancelDto
) => {
  return await request.post<null, ReplaceMaterialCancelDto>(
    `/material/${materialId}/replace-cancel`,
    data
  );
};
