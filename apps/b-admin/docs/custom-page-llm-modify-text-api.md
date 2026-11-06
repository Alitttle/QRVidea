# 自定义页面 - LLM 文本改写/生成接口（前端速查）

本文档面向**前端**，用于在管理端场景下调用「按提示词改写或生成纯文本」接口：传入**必填提示词**与**可选原文**；原文可省略或为空字符串，此时模型仅根据提示词生成文本。响应为 **SSE（Server-Sent Events）流式**，事件字段与 `POST /custom-page/chat` 一致，便于复用同一套消费逻辑。

> 聊天式编辑 GrapesJS HTML（SSE）：[`custom-page-chat-api.md`](./custom-page-chat-api.md)

---

## 1. 接口作用

| 项目         | 说明                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **功能**     | 将用户**提示词**（必填）与**原文**（可选）交给 LLM，以流式片段输出结果文本：有原文时按提示词改写/润色/扩写等；无原文时按提示词直接生成。 |
| **模型**     | 服务端固定为 **DeepSeek `deepseek-chat`**（与全局 `llmConfig.model` 无关）。                                                             |
| **典型场景** | 文案优化、标题生成、根据要点扩写段落、仅给需求时生成草稿等。                                                                             |

---

## 2. 请求说明

| 项目             | 说明                                                                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Method**       | `POST`                                                                                                                                               |
| **URL**          | `/custom-page/llm/modify-text`（相对当前服务 baseURL）                                                                                               |
| **鉴权**         | 与自定义页面模块一致：请求头 **`x-auth-token`** 为管理端登录后的 token（Redis 中 `jwtType === 'manage'`）；Swagger 安全项名常为 **`manage-token`**。 |
| **Content-Type** | `application/json`（请求体）                                                                                                                         |

### 2.1 请求体（Body）

```ts
interface ModifyTextWithLlmDto {
  /** 可选。待处理原文；省略或 "" 表示无原文，仅按 prompt 生成 */
  text?: string; // 若有，单字段最大长度 64000（与后端校验一致）
  /** 必填。对原文的修改说明，或无原文时的生成要求；会先 trim，trim 后不能为空，最大 8000 */
  prompt: string;
}
```

| 字段     | 类型     | 必填   | 说明                                                                          |
| -------- | -------- | ------ | ----------------------------------------------------------------------------- |
| `prompt` | `string` | **是** | 提示词；服务端会先 `trim`，**trim 后不得为空**；最大长度 8000。               |
| `text`   | `string` | 否     | 原文；可不传或传 `""`；仅空白也视为「无原文」，走纯生成文案。最大长度 64000。 |

**示例：有原文**

```json
{
  "text": "欢迎参加本次活动。",
  "prompt": "改成更正式的书面语，保留原意，不超过 30 字。"
}
```

**示例：无原文**

```json
{
  "prompt": "写一句 20 字以内的直播开场白，语气热情、口语化。"
}
```

---

## 3. 响应说明（SSE 流式）

响应为 **SSE**，**非** JSON 一次性 `PortResult`。格式与 [`POST /custom-page/chat`](./custom-page-chat-api.md) 相同。

| 项目             | 说明                             |
| ---------------- | -------------------------------- |
| **Content-Type** | `text/event-stream`              |
| **Connection**   | `keep-alive`                     |
| **格式**         | 每行一条事件：`data: <JSON>\n\n` |

### 3.1 事件类型

每条 `data` 为 JSON 字符串，字段含义与 `/custom-page/chat` 一致：

| 字段               | 含义                                                                         |
| ------------------ | ---------------------------------------------------------------------------- |
| `content`          | 当前一块模型输出的**正文片段**（即结果文本的一部分），按顺序拼接得到完整结果 |
| `reasoningContent` | 思维链片段（若模型返回）；`deepseek-chat` 通常无此项，保留与 chat 接口对齐   |
| `done`             | 为 `true` 表示流正常结束；此前所有 `content` 拼接即为完整结果文本            |
| `error`            | 出错时的说明字符串；出现后流结束（如 LLM 无输出、调用异常等）                |

### 3.2 成功与失败

- **成功**：多条 `data: {"content":"..."}`（及可选的 `reasoningContent`），最后 `data: {"done":true}`。
- **失败**：一条 `data: {"error":"..."}` 后结束（例如「LLM 未返回有效文本，请稍后重试」）。
- **参数校验失败**：在流建立前由 Nest 返回 HTTP `400` 等，body 为校验错误格式（与全局 `ValidationPipe` 一致），不会进入 SSE 流。

---

## 4. 前端实现要点

1. **鉴权**：与其它 `custom-page` 接口相同，带上 **`x-auth-token`**。
2. **提示词必填**：提交前可对 `prompt` 做 `trim()`，避免仅空格触发 400。
3. **原文可选**：不传 `text` 或传 `""` 均可。
4. **消费方式**：与 `/custom-page/chat` 相同，使用 `fetch` + `ReadableStream` 解析 `data: ` 行，将 `content` 顺序拼成完整字符串即可（可直接复用或抽取 chat 的 SSE 解析逻辑）。
5. **与改 HTML 区分**：改页面结构仍用 `POST /custom-page/chat`。

### 4.1 `fetch` + 拼接 `content` 示例

```ts
async function modifyTextWithLlmStream(
  manageToken: string,
  body: { prompt: string; text?: string }
): Promise<string> {
  const res = await fetch('/custom-page/llm/modify-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-auth-token': manageToken
    },
    body: JSON.stringify(body)
  });

  if (!res.ok || !res.body) {
    throw new Error(res.statusText);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    for (const line of chunk.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const raw = line.slice(6).trim();
      if (!raw) continue;
      try {
        const data = JSON.parse(raw) as {
          content?: string;
          reasoningContent?: string;
          done?: boolean;
          error?: string;
        };
        if (data.error) throw new Error(data.error);
        if (typeof data.content === 'string') fullText += data.content;
        if (data.done) return fullText;
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }

  return fullText;
}
```

（若流在未收到 `done` 时结束，可按业务决定是否抛错或直接使用已拼接的 `fullText`。）

---

## 5. 小结

| 项目     | 说明                                                                   |
| -------- | ---------------------------------------------------------------------- |
| 接口     | `POST /custom-page/llm/modify-text`                                    |
| 入参     | `{ prompt: string, text?: string }`                                    |
| 响应     | SSE：`content` / `reasoningContent` 多次，最后 `done: true` 或 `error` |
| 结果文本 | 对所有 `content` 按顺序拼接                                            |
| 鉴权     | Header `x-auth-token`（管理端）                                        |
| 模型     | `deepseek-chat`（服务端固定）                                          |
