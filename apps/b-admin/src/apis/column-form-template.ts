import { request } from '@/request';
import { resolveApiHost } from '@/utils/vod-private-runtime';
import { TOKEN_KEY } from '@/utils/const';
import type {
  CreateFormTemplateParams,
  UpdateFormTemplateParams,
  GetFormTemplateListParams,
  GetFormTemplateListResponse,
  FormTemplate,
  GetFormRecordsParams,
  GetFormRecordsResponse,
  GetTemplateColumnsParams,
  GetTemplateColumnsResponse,
  ViewerFormRecord,
  ReviewFormRecordParams,
  DownloadFormRecordsParams,
  BatchDeleteFormTemplateParams,
  BatchDeleteFormTemplateResponse
} from '@/types/column-form-template';

const api = request as any;

export const createFormTemplateApi = async (
  data: CreateFormTemplateParams
): Promise<{ template: FormTemplate }> => {
  return await api.post('/column-form-template/create', data);
};

export const getFormTemplateListApi = async (
  params: GetFormTemplateListParams
): Promise<GetFormTemplateListResponse> => {
  return await api.get('/column-form-template/list', params);
};

export const getFormTemplateDetailApi = async (
  id: number
): Promise<{ template: FormTemplate }> => {
  return await api.get(`/column-form-template/${id}`);
};

export const updateFormTemplateApi = async (
  id: number,
  data: UpdateFormTemplateParams
): Promise<void> => {
  return await api.post(`/column-form-template/${id}/update`, data);
};

export const deleteFormTemplateApi = async (id: number): Promise<void> => {
  return await api.post(`/column-form-template/${id}/delete`);
};

export const batchDeleteFormTemplateApi = async (
  data: BatchDeleteFormTemplateParams
): Promise<BatchDeleteFormTemplateResponse> => {
  return await api.post('/column-form-template/batch-delete', data);
};

export const getColumnFormRecordsApi = async (
  columnId: number | string,
  params: GetFormRecordsParams
): Promise<GetFormRecordsResponse> => {
  return await api.get(`/column-form-template/${columnId}/records`, params);
};

export const getTemplateRecordsApi = async (
  templateId: number,
  params: GetFormRecordsParams
): Promise<GetFormRecordsResponse> => {
  return await api.get(
    `/column-form-template/template/${templateId}/records`,
    params
  );
};

/** 按观众 ID 查询当前账号下跨专栏的信息登记记录（见 docs/按观众查询信息登记记录.md） */
export const getViewerFormRecordsApi = async (
  viewerId: string,
  params: GetFormRecordsParams
): Promise<GetFormRecordsResponse> => {
  return await api.get(
    `/column-form-template/viewer/${encodeURIComponent(viewerId)}/records`,
    params
  );
};

export const getTemplateColumnsApi = async (
  templateId: number,
  params: GetTemplateColumnsParams
): Promise<GetTemplateColumnsResponse> => {
  return await api.get(
    `/column-form-template/template/${templateId}/columns`,
    params
  );
};

export const getFormRecordDetailApi = async (
  recordId: number
): Promise<ViewerFormRecord> => {
  return await api.get(`/column-form-template/record/${recordId}`);
};

export const downloadFormRecordsApi = async (
  params: DownloadFormRecordsParams
): Promise<void> => {
  const token = localStorage.getItem(TOKEN_KEY);
  const baseUrl = resolveApiHost();
  const searchParams = new URLSearchParams({
    templateId: String(params.templateId)
  });
  if (params.columnId !== undefined) {
    searchParams.set('columnId', String(params.columnId));
  }
  const url = `${baseUrl}/column-form-template/download?${searchParams.toString()}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { [TOKEN_KEY]: token || '' },
    credentials: 'include'
  });

  if (!response.ok) throw new Error('下载失败');

  const blob = await response.blob();
  const contentDisposition = response.headers.get('Content-Disposition');
  let filename = 'download.csv.gz';
  if (contentDisposition) {
    const match = contentDisposition.match(
      /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/
    );
    if (match?.[1])
      filename = decodeURIComponent(match[1].replace(/['"]/g, ''));
  }

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
};

export const reviewFormRecordApi = async (
  recordId: number,
  data: ReviewFormRecordParams
): Promise<void> => {
  return await api.post(
    `/column-form-template/record/${recordId}/review`,
    data
  );
};
