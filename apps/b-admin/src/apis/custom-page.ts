import { request } from '@/request/index';
import { resolveApiHost } from '@/utils/vod-private-runtime';
import { TOKEN_KEY } from '@/utils/const';

export interface CustomPageItem {
  id: string;
  pageName: string;
  description?: string;
  status: 'draft' | 'published';
  htmlUrl?: string;
  cssUrl?: string;
  jsUrl?: string;
  /** 合并后的完整 HTML 页面地址（发布用） */
  fullHtmlUrl: string;
  /** 已发布页面的内容 hash，用于判断是否有修改 */
  fullHtmlHash?: string;
  createdAt?: string;
  updatedAt?: string;
  previewUrl?: string;
}

export interface CustomPageListParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
}

export interface CustomPageListRes {
  list: CustomPageItem[];
  total: number;
}

export interface CreateCustomPageParams {
  pageName: string;
  description?: string;
}

export interface UpdateCustomPageParams {
  pageName?: string;
  description?: string;
  htmlUrl?: string;
  cssUrl?: string;
  jsUrl?: string;
  status?: 'draft' | 'published';
  previewUrl: string;
}

export interface PublishCustomPageParams {
  /** 合并后的完整 HTML 页面地址（发布用入口，固定不变） */
  fullHtmlUrl: string;
  /** 当前发布内容的 hash，用于服务端保存并判断是否有修改 */
  fullHtmlHash: string;
}

/**
 * 获取超级二维码列表
 */
export const getCustomPageListApi = async (
  params: CustomPageListParams
): Promise<CustomPageListRes> => {
  const api = request as any;
  return (await api.get('/custom-page/list', params)) as CustomPageListRes;
};

/**
 * 获取超级二维码详情
 */
export const getCustomPageDetailApi = async (
  id: string
): Promise<CustomPageItem> => {
  return await request.get<CustomPageItem, undefined>(
    `/custom-page/${id}`,
    undefined
  );
};

/**
 * 创建超级二维码
 */
export const createCustomPageApi = async (
  data: CreateCustomPageParams
): Promise<CustomPageItem> => {
  return await request.post<CustomPageItem, CreateCustomPageParams>(
    '/custom-page/create',
    data
  );
};

/**
 * 更新超级二维码
 */
export const updateCustomPageApi = async (
  id: string,
  data: UpdateCustomPageParams
): Promise<CustomPageItem> => {
  return await request.post<CustomPageItem, UpdateCustomPageParams>(
    `/custom-page/${id}/update`,
    data
  );
};

/**
 * 删除超级二维码
 */
export const deleteCustomPageApi = async (id: string): Promise<void> => {
  return await request.post<void, undefined>(
    `/custom-page/${id}/delete`,
    undefined
  );
};

/**
 * 发布超级二维码
 */
export const publishCustomPageApi = async (
  id: string,
  data: PublishCustomPageParams
): Promise<CustomPageItem> => {
  return await request.post<CustomPageItem, typeof data>(
    `/custom-page/${id}/publish`,
    data
  );
};

/**
 * 取消发布超级二维码
 */
export const unpublishCustomPageApi = async (
  id: string
): Promise<CustomPageItem> => {
  return await request.post<CustomPageItem, undefined>(
    `/custom-page/${id}/unpublish`,
    undefined
  );
};

export interface ContentPresetCatalogItem {
  /** 与侧栏预设（`content-presets.js` + `editor-presets`）中的 `id` 一致 */
  id: string;
  previewText: string;
}

export interface ChatWithLlmDto {
  message: string;
  html: string;
  /**
   * 可选：内容预设目录（id + 预览文案）。模型若需插入整块预设，应在 HTML 中输出
   * `<预设id></预设id>`，前端再替换为对应预设的完整 html。
   */
  presetCatalog?: ContentPresetCatalogItem[];
  /**
   * 可选：底部导航多页结构说明（固定文案），供模型生成与手动添加一致的 page-container + nav。
   */
  bottomNavStructureGuide?: string;
  /**
   * 可选：预设优先与视觉风格说明（固定文案），供模型尽量使用占位组件并无匹配时对齐侧栏风格。
   */
  presetDesignGuide?: string;
}

export interface ChatWithLlmSSECallbacks {
  onChunk: (chunk: string, accumulated: string) => void;
  onReasoning?: (chunk: string, accumulated: string) => void;
  onDone: (fullHtml: string) => void;
  onError: (error: string) => void;
}

/**
 * 通过 SSE 流式聊天让 LLM 修改超级二维码内容
 * 每收到一个 content chunk 调用 onChunk；流结束时调用 onDone；出错时调用 onError
 */
export const chatWithLlmSSE = async (
  data: ChatWithLlmDto,
  callbacks: ChatWithLlmSSECallbacks,
  signal?: AbortSignal
): Promise<void> => {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers[TOKEN_KEY] = token;
  }

  const res = await fetch(`${resolveApiHost()}/custom-page/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
    signal
  });

  if (!res.ok || !res.body) {
    throw new Error(res.statusText || '请求失败');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullHtml = '';
  let reasoningText = '';
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const json = line.slice(6).trim();
      if (!json || json === '[DONE]') continue;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(json);
      } catch {
        continue;
      }

      if (typeof parsed.error === 'string') {
        callbacks.onError(parsed.error);
        return;
      }
      if (typeof parsed.reasoningContent === 'string') {
        reasoningText += parsed.reasoningContent;
        callbacks.onReasoning?.(parsed.reasoningContent, reasoningText);
      }
      if (typeof parsed.content === 'string') {
        fullHtml += parsed.content;
        callbacks.onChunk(parsed.content, fullHtml);
      }
      if (parsed.done === true) {
        callbacks.onDone(fullHtml);
        return;
      }
    }
  }

  if (fullHtml) {
    callbacks.onDone(fullHtml);
  }
};

export interface ModifyTextWithLlmDto {
  /** 可选；省略或空表示无原文，仅按 prompt 生成 */
  text?: string;
  /** 必填；trim 后不能为空 */
  prompt: string;
}

export interface ModifyTextWithLlmSSECallbacks {
  onChunk: (chunk: string, accumulated: string) => void;
  onDone: (fullText: string) => void;
  onError: (error: string) => void;
}

/**
 * SSE 流式：按提示词改写/生成纯文本（POST /custom-page/llm/modify-text）
 */
export const modifyTextWithLlmSSE = async (
  data: ModifyTextWithLlmDto,
  callbacks: ModifyTextWithLlmSSECallbacks,
  signal?: AbortSignal
): Promise<void> => {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers[TOKEN_KEY] = token;
  }

  const body: Record<string, string> = {
    prompt: data.prompt
  };
  if (data.text !== undefined && data.text !== '') {
    body.text = data.text;
  }

  const res = await fetch(`${resolveApiHost()}/custom-page/llm/modify-text`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  });

  if (!res.ok || !res.body) {
    throw new Error(res.statusText || '请求失败');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const json = line.slice(6).trim();
      if (!json || json === '[DONE]') continue;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(json);
      } catch {
        continue;
      }

      if (typeof parsed.error === 'string') {
        callbacks.onError(parsed.error);
        return;
      }
      if (typeof parsed.content === 'string') {
        fullText += parsed.content;
        callbacks.onChunk(parsed.content, fullText);
      }
      if (parsed.done === true) {
        callbacks.onDone(fullText);
        return;
      }
    }
  }

  if (fullText) {
    callbacks.onDone(fullText);
  }
};
