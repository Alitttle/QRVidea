## 获取字幕文件地址

> apisix-internal-test.polyv.net 测试环境域名  
  apisix-internal.polyv.net 线上环境域名

**接口说明**:获取字幕文件地址

**接口地址**:`/v1/video/get-srt-url`

**请求方式**：`get`

**consumes**:``

**produces**:`["*/*"]`

**请求参数**：

| 参数名称 | 说明 | in | 是否必须 | 类型 | schema |
| ------------ | -------------------------------- |-----------|--------|----|--- |
| videoPoolId | videoPoolId | query | false | string |   |





**响应数据**:


```json
{
    "code": 0,
    "data": {
        "srtUrl": "",
        "userId": "",
        "videoPoolId": ""
    },
    "encryption": true,
    "error": {
        "code": 0,
        "desc": ""
    },
    "requestId": "",
    "status": "",
    "success": true
}
```



**响应参数说明**:

| 参数名称 | 说明 | 类型 | schema |
| ------------ | -------------------|-------|----------- |
| code | 状态码，与 http 状态码相同，用于确定基本的响应状态 | int32 |   |
| data | 成功响应的数据 | string | [VideoSrtUrlVO](#/menuLi/v1/video/get-srt-url/_VideoSrtUrlVO) |
| encryption | 数据是否加密 | boolean |   |
| error | 失败响应的错误信息，成功则为空 | string | [Error](#/menuLi/v1/video/get-srt-url/_Error) |
| requestId | 请求ID，每次请求生成的唯一的 UUID，仅可用于排查、调试，不应该和业务挂上钩 | string |   |
| status | 响应结果，由业务决定，成功返回success，失败返回error | string |   |
| success |  | boolean |   |




**schema属性说明**

**VideoSrtUrlVO**

| 参数名称 | 说明 | 类型 | schema |
| ------------ | ------------------|--------|----------- |
| srtUrl | 字幕地址 | string |  |
| userId | 用户ID | string |  |
| videoPoolId | 视频ID | string |  |


**Error**

| 参数名称 | 说明 | 类型 | schema |
| ------------ | ------------------|--------|----------- |
| code | 错误代码，用于确定具体的错误原因 see ErrorCode | int32 |  |
| desc | 错误描述，与 error.code 对应 | string |  |





**响应状态码说明**:

| 状态码 | 说明 | schema |
| ------------ | -------------------------------- |---------------------- |
| 200 | OK | ResponseVO«VideoSrtUrlVO» |
| 401 | Unauthorized |  |
| 403 | Forbidden |  |
| 404 | Not Found |  |




