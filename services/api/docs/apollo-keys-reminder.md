# 本期需新增的 Apollo 配置（备忘）

> 需求：酷播云手机版（小程序）—— 上传上限 + 到期/流量订阅提醒  
> 监听代码：`src/common/apollo/index.ts`（约 339–354 行）  
> 详细字段说明见：`docs/mobile-console-api.md` §7

## Portal 位置

| 项 | 值 |
|---|---|
| appId | `polyv-cuplayer` |
| cluster | `default` |
| namespace | **`application`**（已订阅；也可配在 `backend.vod-datasource`，同一套 key 白名单） |

**顺序：先发代码（已有默认值与监听），再在 portal 加配置。**  
未配也能启动；提醒发送 / 小程序订阅弹窗依赖下面的模板相关 key。

---

## 三个 key

### 1. `upload.applet.maxFileSize`（可选）

| | |
|---|---|
| 含义 | 小程序上传单个视频大小上限（单位 **byte**） |
| 代码默认 | `524288000`（500MB） |
| 不配时 | 走默认 500MB，本地/测试可正常上传 |
| 何时配 | 要改上限时再配；不配也不阻塞联调 |

示例：`524288000`

---

### 2. `notification.applet.templateId`（提醒联调必配）

| | |
|---|---|
| 含义 | 微信订阅消息模板 ID（公共模板「账户余额提醒」） |
| 代码默认 | 空字符串 |
| 不配时 | `GET /notification/applet-config` → `enabled=false`；小程序不弹订阅窗；worker 只扫描落库、**不调微信发送** |
| 前置 | 运营在 [mp.weixin.qq.com](https://mp.weixin.qq.com) 确认类目下可用，拿到 `template_id` |

已核实（小程序「酷播云极速」AppID `wx0837b24523f9e860`，模版编号 30792）：

```
fnAaCNpVGrGfApB3Nf56EZ0hA7NUU-0c9W8_pxR-9rU
```

---

### 3. `notification.applet.keywordMap`（提醒联调必配）

| | |
|---|---|
| 含义 | 微信模板 keyword → 业务字段名（JSON） |
| 代码默认 | `{}` |
| 不配时 | 发得出请求但字段可能对不上 / 为空，需按真实模板 keyword 填 |
| 原则 | 模板定了只改配置，不改代码发版 |

已核实模板字段与推荐配置（`amount1` 只能是数字，映射 `balance`）：

```json
{
  "thing4": "packageName",
  "amount1": "balance",
  "thing3": "tip"
}
```

| 微信 keyword | 业务字段 | 到期填什么 | 流量填什么 |
|---|---|---|---|
| `thing4` 计划名称 | `packageName` | 套餐名 | 套餐名 |
| `amount1` 账户余额 | `balance` | 剩余天数（如 `30`） | 已用百分比（如 `80`） |
| `thing3` 温馨提示 | `tip` | `剩余30天，YYYY-MM-DD到期` | `流量已用80%` |

其它可用业务字段（未映射到当前模板，备用）：`accountName`、`remainingDays`、`expireDate`、`flowUsed`、`flowTotal`、`flowAvailable`、`flowPercent`、`notificationType`。

不要映射 `openId` / 手机号。

---

## 环境 checklist

| 环境 | `upload.applet.maxFileSize` | `notification.applet.templateId` | `notification.applet.keywordMap` |
|---|---|---|---|
| 本地 / FAT | 可不配 | 要验订阅弹窗 / 真发送时再配 | 同左 |
| 预发 / 生产 | 按需 | **必配**（否则提醒发不出） | **必配** |

配完后确认 node 进程已加载到新值（Apollo 热更新走白名单 case；必要时重启主服务 + worker）。

---

## 相关代码

- 上传上限：`src/common/apollo/upload-setting.ts` → `GET /cos/get-post-policy` 的 `maxFileSize` / policy
- 提醒配置：`src/common/apollo/notification-setting.ts` → `GET /notification/applet-config`、worker 扫描发送
- 小程序读配置：`GET /notification/applet-config`（不硬编码 templateId）
