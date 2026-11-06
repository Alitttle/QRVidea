# 免注册试用接口

`POST /auth/trial`

首次请求会根据浏览器侧 `clientId` 创建一个试用账号，并返回该账号的
`userId` 与 `token`。同一 `clientId` 在 14 天有效期内再次请求时，会恢复
原试用账号并返回新的会话 token，不再创建第二个空账号。

请求可同时携带当前共享会话头 `x-auth-token`。如果该 token 仍属于有效试用
账号，服务端会优先复用它，并重新建立 `clientId` 与该账号的映射；这用于兼容
升级前已经拿到试用 token、但尚未写入映射的浏览器。

请求体：

```json
{
  "clientId": "browser-generated-uuid"
}
```

响应数据：

```json
{
  "userId": "trial-user-id",
  "token": "manage-session-token"
}
```

新建频率限制只在确认没有可复用试用账号后执行。同一浏览器恢复已有试用不受
“试用创建过于频繁”提示影响。
