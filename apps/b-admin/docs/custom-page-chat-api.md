# 超级二维码 - 聊天编辑接口（Chat with LLM，流式）

本文档面向**前端 / Agent**，用于在超级二维码编辑场景中调用「聊天编辑」接口：把用户自然语言指令和当前 GrapesJS 的 HTML 发给后端，由 LLM 生成修改后的 HTML，以 **SSE 流式** 返回，前端边收边展示或最后用完整 HTML 更新画布。

---

## 1. 接口作用

- **功能**：用户用自然语言描述对当前页面的修改需求（如「把标题改成红色」「在第二段下面加一个按钮」），前端将**用户消息**和**当前页面的 HTML** 发给该接口；后端调用 LLM，按指令修改 HTML，并以 **Server-Sent Events (SSE)** 流式返回内容，避免长时等待导致接口超时。
- **前端用法**：前端/Agent 使用 `fetch` 等消费 SSE 流，可逐块拼接得到完整新 HTML，再用其替换 GrapesJS 画布内容，实现「对话式编辑页面」。

---

## 2. 请求说明

| 项目             | 说明                                                        |
| ---------------- | ----------------------------------------------------------- |
| **Method**       | `POST`                                                      |
| **URL**          | `/custom-page/chat`（相对当前服务 baseURL）                 |
| **鉴权**         | 需携带管理端鉴权（如 `manage-token`），与同模块其他接口一致 |
| **Content-Type** | `application/json`                                          |

### 2.1 请求体（Body）

```ts
interface ContentPresetCatalogItem {
  id: string;
  previewText: string;
}

interface ChatWithLlmDto {
  /** 用户聊天提问内容，即用户对页面的修改要求 */
  message: string; // 必填，非空，最大长度 2000
  /** 当前 GrapesJS 页面对应的 HTML（完整片段，用于给 LLM 理解并修改） */
  html: string; // 必填，非空
  /**
   * 可选：侧栏组件预设目录（标题、正文、图片、导航、底部导航、分割线、视频、专栏、分类等，
   * 与 `content-presets.js` / `editor-presets` 中每条带 `html` 的预设的 `id`、`previewText` 对应；不含「主题」色板）。
   * 若模型判断应插入整块预设模块，应在返回的 HTML 中使用占位标签 `<预设id></预设id>`（例如 `<content-01></content-01>`、`<title-01></title-01>`）；
   * 前端收到完整 HTML 后，会将这些占位符替换为对应预设的完整 `html` 片段后再写入画布。
   */
  presetCatalog?: ContentPresetCatalogItem[];
  /** 可选：底部导航多页结构说明（固定长文案），服务端拼入 system prompt，便于模型生成与编辑器一致的 `page-container` + `bottom-nav` */
  bottomNavStructureGuide?: string;
  /** 可选：预设优先策略与侧栏预设视觉规范（固定长文案），服务端拼入 system prompt */
  presetDesignGuide?: string;
}
```

- **message**：用户输入的自然语言修改要求，例如「把主标题字体改成 24px」「在第一个 div 下增加一个蓝色按钮」。
- **html**：当前画布对应的 HTML 字符串。一般从 GrapesJS 编辑器中取得（例如 `editor.getHtml()` 或当前编辑中的 HTML 片段），需为完整、可被 LLM 解析的 HTML。
- **presetCatalog**（可选）：由前端每次请求从全部内容预设组装 `{ id, previewText }[]` 传入；服务端应在 system prompt 中告知模型该列表及 `<id></id>` 占位约定，以便模型选用预设而非手写大块 HTML。
- **bottomNavStructureGuide**（可选）：底部导航与多页的硬性约定（`data-pages`、`page-container`、`data-target-page` 等）；前端可在每次聊天中传入固定说明，服务端拼入 system prompt。前端在收到 LLM HTML 后还会对底部导航片段做归一化，与手动添加行为对齐。
- **presetDesignGuide**（可选）：强调优先使用预设占位、并描述与侧栏一致的主题变量/圆角/间距等视觉规范；前端可传固定文案（如 `preset-llm-design-guide.ts` 导出内容），服务端拼入 system prompt。

---

## 3. 响应说明（SSE 流式）

响应为 **SSE（Server-Sent Events）** 流，非 JSON 一次性返回。

| 项目             | 说明                             |
| ---------------- | -------------------------------- |
| **Content-Type** | `text/event-stream`              |
| **Connection**   | `keep-alive`                     |
| **格式**         | 每行一条事件：`data: <JSON>\n\n` |

### 3.1 事件类型

每条 `data` 为 JSON 字符串，可能包含以下字段（同一条事件中可能同时出现 `content` 与 `reasoningContent`，也可能只出现其一）：

| 字段               | 含义                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `content`          | 当前这一块 LLM 输出的正文（HTML 片段），可多次出现，需按顺序拼接得到完整新 HTML                                                     |
| `reasoningContent` | 思维链内容（如 DeepSeek Reasoner 等模型的 reasoning_content），可多次出现，按顺序拼接可展示「思考过程」；非思维链模型不会返回该字段 |
| `done`             | 为 `true` 表示流结束，此前所有 `content` 拼接即为完整新 HTML                                                                        |
| `error`            | 出错时的错误信息字符串，出现时表示流结束且为失败                                                                                    |

### 3.2 成功流程

1. 可能先收到多条 `data: {"reasoningContent":"..."}`（思维链，若有）；再收到多条 `data: {"content":"<chunk1>"}`、`data: {"content":"<chunk2>"}` …
2. 最后一条为 `data: {"done":true}`
3. 前端将全部 `content` 按顺序拼接得到完整 HTML，再用其更新 GrapesJS 画布；`reasoningContent` 可按需单独展示（如「思考过程」区域），不参与画布更新。

### 3.3 失败流程

- 收到一条 `data: {"error":"错误信息"}` 后流结束。
- 前端应提示用户该错误信息，不要用不完整或旧数据覆盖画布。

---

## 4. 前端 / Agent 实现要点

### 4.1 调用前

1. **拼装 message**：直接使用用户输入，或由 Agent 整理成一句「修改要求」；长度不超过 2000 字符。
2. **获取当前 HTML**：从 GrapesJS 编辑器取当前画布 HTML（如 `editor.getHtml()`），保证是当前正在编辑的完整片段。
3. **鉴权**：请求头携带与「超级二维码」其他接口相同的鉴权（如 `manage-token`）。

### 4.2 消费 SSE 流示例

```ts
const res = await fetch('/custom-page/chat', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${manageToken}`
  },
  body: JSON.stringify({
    message: userInput.trim(),
    html: editor.getHtml()
  })
});

if (!res.ok || !res.body) {
  // 处理 HTTP 错误
  throw new Error(res.statusText);
}

const reader = res.body.getReader();
const decoder = new TextDecoder();
let fullHtml = '';
let reasoningText = ''; // 思维链（可选展示）

while (true) {
  const { value, done } = await reader.read();
  if (done) break;
  const text = decoder.decode(value, { stream: true });
  const lines = text.split('\n');
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const json = line.slice(6);
      if (json === '[DONE]') continue;
      try {
        const data = JSON.parse(json);
        if (data.error) {
          throw new Error(data.error);
        }
        if (typeof data.reasoningContent === 'string') {
          reasoningText += data.reasoningContent;
          // 可选：在「思考过程」区域边收边展示
        }
        if (typeof data.content === 'string') {
          fullHtml += data.content;
          // 可选：边收边更新 UI 或打 typing 效果
        }
        if (data.done) break;
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
}

// 用 fullHtml 更新 GrapesJS 画布；reasoningText 可用于展示思维链（若有）
```

### 4.3 调用后

1. **成功**：用拼接得到的 `fullHtml` 更新 GrapesJS 画布（例如设置组件或导入 HTML），并可选提示「已按你的要求修改」。
2. **失败**：若收到 `error` 事件或流异常，提示用户对应错误信息，不要用不完整/旧数据覆盖画布。
3. **网络/解析错误**：按通用请求错误处理，提示重试或检查网络。

### 4.4 与 GrapesJS 的配合

- 后端流式返回的内容拼接后是「修改后的完整 HTML 片段」，并会尽量保留 GrapesJS 的 `data-gjs-*` 等属性（参见服务端 system prompt），以便编辑器能较好恢复结构。
- 前端在替换画布内容时，建议使用 GrapesJS 官方提供的加载 HTML 的方法（如 `editor.setComponents(parserResult)` 或等价 API），避免直接 innerHTML 导致编辑器状态错乱。

---

## 5. 小结

| 项目     | 说明                                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 接口     | `POST /custom-page/chat`                                                                                                                     |
| 入参     | `{ message, html, presetCatalog?, bottomNavStructureGuide?, presetDesignGuide? }`                                                            |
| 响应     | SSE 流：`data: {"content":"..."}` 和/或 `data: {"reasoningContent":"..."}` 多次，最后 `data: {"done":true}` 或失败时 `data: {"error":"..."}` |
| 前端职责 | 传当前 HTML + 用户指令，消费 SSE 流：用 `content` 拼接出完整 HTML 更新画布，按需展示 `reasoningContent`（思维链），并做错误与鉴权处理        |

按上述约定即可由前端或 Agent 正确调用该接口并完成「聊天编辑页面」的闭环，且避免长时等待超时。
