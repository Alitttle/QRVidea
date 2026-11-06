# 视频审核接口

视频审核属于平台超管能力。商家账号只能读取自己账号的审核记录，不能执行通过或驳回。

## 超管登录

`POST /super-manager/auth/login`

```json
{
  "username": "platformadmin",
  "password": "首次交付密码"
}
```

后续请求使用响应中的 `accessToken`：

```text
x-auth-token: <accessToken>
```

## 跨账号审核队列

`GET /super-manager/video-review/list`

查询参数：

- `page`: 页码。
- `pageSize`: 每页数量，最大 100。
- `status`: `pending`、`reviewing`、`approved`、`rejected`、`forbidden`、`all`。
- `keyword`: 视频标题、视频 ID 或账号 ID。
- `userid`: 按 B 端账号筛选。

列表数据来自全部 `video_pool_[0-9a-z]` 视频分表，并补充商家名称、上传者、封面、时长、审核状态和最近审核信息。

## 审核详情

`GET /super-manager/video-review/:videoPoolId`

返回视频信息、历史审核记录和当前观看站安全播放页地址。超管不直接读取私有的原始 MP4 文件。

## 审核操作

`POST /super-manager/video-review/:videoPoolId/review`

```json
{
  "action": "approve",
  "reason": ""
}
```

字段：

- `action`: `approve` 或 `reject`。
- `reason`: 审核意见，驳回时必填，最多 500 个字符。

状态变化：

- `approve`: 待审核、审核中或已驳回变为已发布。
- `reject`: 待审核、审核中或已驳回变为审核不通过。

每次操作写入 `video_review_log`，保存审核前后状态、审核人、审核意见和时间。

## 商家审核记录

`GET /video/review-history/:videoPoolId`

使用普通商家 `x-auth-token`。接口会校验视频属于当前商家账号，只返回审核记录，不返回审核操作能力。

## 已停用入口

`POST /video/review` 保留为兼容地址，但固定返回 `403`，禁止商家自行审核视频。
