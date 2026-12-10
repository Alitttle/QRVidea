# 试用计量与认证调整（2026-11-11）

## 暂停收费阶段（2026-11-28）

私有化部署和禁用计费的环境不再执行访客工作区的 14 天到期限制。`GET /watch-resolver/trial-status` 在该模式下返回 `expiresAt: null` 和 `expired: false`。访客可继续读写工作区和分享已发布的内容，容量和频率限制照常执行。

## 密码与验证码

新建/修改/重置密码使用 `auth/password-policy.ts`：8–20字符，包含数字、大写和小写字母。登录DTO不提高复杂度门槛，观看密码保持原契约。

验证码保留原数值statusCode，增加字符串code与西语默认message。管理端按当前界面语言映射：

| code | 含义 |
| --- | --- |
| CAPTCHA_REQUIRED | 缺少验证码 |
| CAPTCHA_INVALID | 验证码错误 |
| CAPTCHA_EXPIRED | 过期或会话缺失 |
| CAPTCHA_TOO_MANY_REQUESTS | 频率/次数超限 |
| CAPTCHA_SEND_FAILED | 发送失败 |

邮箱注册 `POST /auth/register/email` 与注册验证码 `POST /auth/send-email-code` 的邮箱必填、邮箱格式校验使用西语默认提示。注册的密码必填提示也使用西语。原有 HTTP 400 和 `message` 数组格式保持一致。

邮箱登录先调用 `GET /auth/login-captcha`。响应带 `Cache-Control: no-store`，其中 `data.captchaId` 是挑战标识，`data.imgBase64` 是 SVG 文本。随后向 `POST /auth/login` 发送邮箱、密码、`captchaId` 和 `captchaAnswer`。挑战在 Redis 7 保留 180 秒，第一次校验后即消费。错误、过期或未提交验证码时需获取新图。发布时应一并更新 API 和所有邮箱登录页面。

## 云端 Stripe 配置

仅非 private 部署读取以下环境变量，去除首尾空白；缺省时沿用对应环境配置，当前脱敏配置中的值为空。私有部署忽略这些变量并保持支付关闭。

| 环境变量 | 用途 |
| --- | --- |
| STRIPE_PUBLIC_KEY | Stripe 公钥 |
| STRIPE_SECRET_KEY | 服务端 API 密钥 |
| STRIPE_WEBHOOK_SECRET | Webhook 验签密钥 |
| STRIPE_PRICE_STANDARD | 标准套餐的 Stripe Price ID |
| STRIPE_PRICE_PREMIUM | 高级套餐的 Stripe Price ID |

应在部署进程的秘密配置中注入实际值，不写入源码。测试与正式账号、Price ID 和 Webhook endpoint 应匹配；空配置不会自动启用支付，也不生成默认价格。此次仅验证配置加载和私有隔离，实际 Stripe 沙盒付款、Webhook 和升级恢复仍须联调。

## 试用持久化

- `trial/trial-policy.ts`：首码起算14天、3个资源码、500×1024²字节源文件逻辑空间、100×1024²字节/文件、180秒/视频、6个转码任务、1,000次HTML入口访问。
- 计费部署中新建本地账号初始化未开始状态，原有普通账号不自动补为试用。私有化或关闭计费时，只有免注册访客初始化并使用试用状态，正式账号已有的历史试用记录保留但不再触发访客限额。旧免注册试用缺状态时保留原创建时点，不重发期限。
- 使用既有polyv库 `user_config_item`；`qrveo.trial.v1`保存状态，hash收据保存码/文件/转码/客户端关联。没有DDL。
- 事务对状态行加悲观写锁；批量预留同一事务，失败整体回滚。重复二维码、上传重试、编码重试不重复计量。
- startedAt/expiresAt是服务器毫秒，未首码时为null。Redis登录会话TTL独立，恢复/续期会话不重置业务期限。
- 注册转正保留状态。在计费部署中，只有已知非免费套餐与初始套餐不同、且available_traffic.expirationtime有效时解除限制；不接受客户端声明已付费。MySQL bigint字符串统一转数值，初始私有默认套餐9000不自动算购买升级。

## 接口

### Google 登录

`GET /deploy-info` 在 Google 登录启用时返回 `authProviders` 中的 `google`。API 进程需要通过部署配置注入 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET` 和 `GOOGLE_REDIRECT_URI`，将 `ADMIN_URL` 设为管理端的公开基址。凭证只注入服务端。

单域名生产部署的 `ADMIN_URL` 是 `https://videa.qrveo.com/app/`。Google Web 应用客户端的授权重定向 URI 应与 `GOOGLE_REDIRECT_URI` 精确一致，使用 `https://videa.qrveo.com/backend-api/oauth2/redirect/google`。面向组织外客户时还需检查 Google 同意屏幕的受众和发布状态。[Google OAuth 服务器应用指南](https://developers.google.com/identity/protocols/oauth2/web-server)

`GET /auth/login/google?redirectUrl=…` 只接受已配置管理端基址下的入口 URL。它通过五分钟有效的浏览器 Cookie 绑定授权状态，使用 PKCE S256 跳转 Google。`GET /oauth2/redirect/google` 在通过状态及 Google 邮箱验证后签发原有管理会话，将会话令牌放入前端 URL 片段，前端读取后移除。用户需要在发起登录的浏览器中完成授权。

### GET /viewer/export

保留管理会话、仅主账号导出和现有列表筛选规则，不分页截断。响应为带 UTF-8 BOM 的 CSV，墨西哥默认表头为 `Teléfono,Alias,Nombre,Etiquetas`，下载文件名为 `QRVidea_usuarios_YYYYMMDD.csv`（服务器本地日期）。`Content-Type: text/csv; charset=utf-8` 与现有 Content-Disposition 编码方式保留。

使用现有 csv-stringify 的公式转义：四列中以 `=`、`+`、`-`、`@`、Tab、回车及对应全角符号开头的值会加前导单引号，作为文本导出；CSV 的逗号、引号、UTF-8 内容正常转义。此调整只影响导出，不改数据库中的姓名、昵称、手机号或标签。数据库流打开失败仍在写CSV响应头前返回错误，客户端断开仍销毁流。

### POST /whitelist/import

Excel/CSV导入同时识别西语表头 `Teléfono`（也接受无重音的 `Telefono`）、`Alias`、`Nombre`、`Etiquetas`；继续支持既有中文列名，大小写和首尾空格不影响匹配。`Nombre` 映射用户姓名，保留对子账号携带姓名的现有服务端权限检查。

公式转义后的手机号（如 `'+525512345678`）仅在去掉一个前导单引号后仍符合既有国际手机号规则时还原；任意公式不会因此成为合法手机号。实际导出→XLSX解析→导入的专项验证了UTF-8西语姓名、标签和带+52的手机号。其余带公式保护的文本保留保护字符，不宣称所有受保护文本逐字还原。

### GET /custom-page/list

保留管理会话及自定义页面权限检查。普通列表始终按登录会话的所属主账户过滤；查询参数 `userid` 不再覆盖这个范围，关键字和分页行为保留。所属账号缺失、空串或全空格时返回HTTP403并且不查询页面数据。

超管的 `GET /super-manager/custom-page/list` 继续由 SuperAdminGuard 保护，并可用 `userid` 下钻筛选；普通管理令牌不能通过普通列表切换为全平台查询。

### 自定义页面详情与写入

详情、创建、更新、删除、发布及取消发布与普通列表共用所属账号校验，账号缺失或全空格时HTTP403，在读写仓储、对象删除和缓存刷新前拒绝，不让TypeORM忽略缺失账号的过滤条件。已知账号但页面不属于它时，保留原有“页面不存在”的失败结果。

`POST /custom-page/:id/unpublish` 补齐与发布相同的自定义页面写权限检查：主账号和既有规则允许的操作员可用，其他子账号返回既有权限失败结果，不读写页面或删除文件。目标账号取会话ccUserId，与详情、发布等接口一致。合法取消发布仍转为draft、清除发布字段并清理原对象；超管的独立列表和删除入口不经过普通账号校验。

### GET /auth/login/login-status

需有效管理会话 `x-auth-token`。缺失、过期或观看端令牌返回 HTTP403；有效管理会话返回现有 portResult 包装的 `data: { logged: true }`，并按 ManageAuthGuard 的既有规则续期 Redis 会话。该接口不会创建登录态。POST /auth/login 继续允许未登录调用，游客观看接口不受此变更影响。

### POST /watch-resolver/register-qr

需管理 `x-auth-token`，保留资源归属检查。

```json
{"host":"videa.qrveo.com","pageType":"video","resourceId":"actual-video-pool-id"}
```

pageType支持video/album/material/column/custom_page。成功返回portResult包装的试用状态，非试用data为null。展示vid规范化为pool ID，同资源改样式/重复下载不多占码；界面打开二维码预览会登记并触发首次起算。

### GET /watch-resolver/trial-status

需管理认证。按令牌中的ccUserId（缺省userid）返回所属主账户状态，不接受查询参数指定他人。data含basePackageId、startedAt、expiresAt、expired、qrCodes、bytes、transcodes、scans、limits；非试用为null。查询不启动试用。

### POST /watch-resolver/scan

公开参数同register-qr。域名/资源归属校验后累计访问；Watch HTML middleware调用。刷新/机器人可计数，元数据/资源/Range不计数，不是独立访客或防刷接口。

## 错误与拦截

试用限制返回HTTP403与稳定code、西语message：

`TRIAL_EXPIRED`、`TRIAL_NOT_STARTED`、`TRIAL_QR_LIMIT`、`TRIAL_FILE_LIMIT`、`TRIAL_STORAGE_LIMIT`、`TRIAL_DURATION_LIMIT`、`TRIAL_TRANSCODE_LIMIT`、`TRIAL_SCAN_LIMIT`。

TrialWriteInterceptor在管理守卫后检查内容写入、COS凭证、公开播放/验密/相册/素材。到期保留退出、改密、完善信息、注册转正、结算/对账；子账号按所属账户。没有移除视频管理认证。

RustFS凭证增加可选maxBytes，POST policy限制单文件；素材保留本身更低类型上限。素材完成通过私有S3 HEAD/云端OSS HEAD读取实际大小；视频上传完成对服务端签名源执行ffprobe校验大小/时长，调度转码时再次验证。不能仅信任客户端size/duration。观看表单签发凭证也检查所属试用账户。

## 运行与计量边界

- 依赖既有表/唯一索引、MySQL事务行锁、API ffprobe。2026-11-11在隔离MySQL的23306端口执行真实TrialService事务测试，5项通过：并发首码/三码上限、重复请求幂等、500MB竞争与批量回滚、第1000次扫描竞争、到期与有效套餐恢复。测试只创建临时实例中的测试表，不连接应用数据库；不代表生产锁性能、RustFS或支付集成已经验收。
- 500MB为应用源文件逻辑用量，不是RustFS全桶物理占用；多码率/封面/遗留/临时/放弃的直传对象另需生命周期与容量管理。取消/失败只释放已识别待上传预留。
- 3个码、6个任务累计不因删除恢复。第1,000次已接受访问仍可获取播放数据。
- 到期不删文件；受控媒体每次请求重查期限。不能撤回已缓冲/下载的字节、仍有效的签名直传策略或在途转码。真实私有存储与缓存仍需集成验收。
- 主要目标为RustFS私有部署。云端试用缺少有界凭证则失败，不回退无限制STS；原非试用云端路径保留。私有部署付款原本默认关闭，真实升级需启用付款配置或授权套餐流程。
- 未宣称生产发布、真机扫码、对象级跨租户隔离或付款恢复已经验收；完整结果与上线门槛见根docs/PRELAUNCH_REMEDIATION_20261110.md。

## 公开视频与观看密码

`GET /vod/video/:videoId.json`、`GET /vod/video-no-cache/:videoId.json`、`POST /vod/video/verify-password`仅接受已发布状态60/61（兼容数据库返回字符串）。上传中、转码中、转码完成但未发布、待审核、违规和删除状态均返回原portResult的notFound业务响应，不增加管理登录要求。试用公开访问检查仍在接口调用前执行。

有观看密码时，普通/no-cache响应保留passwordRequired=true，但sourceVideoUrl、m3u8Url、resolutions、PDF信息和可推导媒体路径的缩略图均为空；仅正确的服务端验密响应返回播放地址。已有no-cache专栏对“二维码预览开关”的兼容保留，不绕过发布状态、观看密码或试用到期。

播放器不再信任localStorage的password_success_*标记获取播放权限。刷新后重新验密；本轮加入短期媒体能力票据；不是管理登录凭证，不持久保存验密成功标志。已经下载/缓冲的数据仍受上述访问边界约束。

## 受控媒体接口（私有部署）

### GET /media/stream/:ticket/*path

公开读取，无管理登录要求。ticket为HMAC签名能力，含版本、资源种类、owner、资源ID、限定路径、HLS标志、密码指纹及exp。公开授权24小时，管理预览15分钟；每次读取仍验证数据库中的归属、发布/撤回、当前密码指纹和试用状态，所以有效期不等于公开访问保证。

仅允许固定配置的私有存储或内部nginx-vod上游，不代理用户任意外部URL。路径必须规范化，不允许目录穿越；HLS能力仅覆盖同一视频的清单/片段。相册/专栏封面为精确对象能力，不能升级成视频能力。管理预览允许到期后读取保留的本人文件。

支持GET/HEAD、Range及200/206/416；通过内部60秒S3 GET签名读取，签名不返回浏览器。nginx-vod另需MEDIA_INTERNAL_TOKEN（随机32–128位字母数字/下划线/连字符，不接受占位符）；缺少配置失败关闭。上游错误不泄漏私有URL，禁止跟随任意重定向。返回private,no-store与nosniff；不把重定向登录作为媒体错误。

HLS清单中的相对/绝对媒体URI改为同范围受控地址。页面与管理asset-preview中的HTML/CSS/JSON资源地址重新签发；HTML为不含allow-same-origin的CSP sandbox，防止取得管理站同源存储。媒体响应允许无凭证跨源读取，以支持不透明来源的页面。仅必要的公开播放器JSON/验密端点有对应无凭证CORS；不放开管理头或管理接口。

### GET /media/custom-page/:id?path=...

公开接口，供Watch内部页面代理获取已发布页面资源能力，返回裸JSON {url}。按页面存储的fullHtmlUrl限定目录，未发布、跨目录、试用过期或无归属均拒绝。Watch代理丢弃Cookie、Authorization和x-auth-token后读取能力URL，并保留沙盒CSP；不把管理凭证发到用户页面。

### POST /media/restore-urls

要求ManageAuthGuard及x-auth-token，请求 {text:string}；返回portResult包装的data.text。编辑器保存HTML/JSON前调用，验证文本中每个受控地址的签名、期限及当前用户/所属主账户，再还原存储地址；非本人或过期能力返回403。永久项目存原始地址，读取预览时重新保护，不能把短期ticket当作永久项目URL。

全局MediaResponseInterceptor在管理GET结果中转换已知私有资源为本人预览能力，管理写入前验证/还原能力。公开视频详情和验密由VodCompat绑定具体视频；公开相册/页面/专栏使用各自父资源范围，Material公共预览只授权对应素材。外部客户URL不机械代理。

### 部署与限制

Compose/Helm/辅助初始化脚本将vod-upload、vod-mp4、vod-material设为private；RustFS与nginx-vod直连端口限制在内部/回环。需要API、worker、Admin、Watch、nginx-vod、Secret、桶策略同步发布与回滚，不能只应用单个网关片段。现有公开对象缓存必须另外确认失效。已完成本地HTTP/浏览器/真实Nginx替身测试，真实RustFS、生产路由、手机和付款沙盒仍待验收。

## 私有素材上传与替换续修（2026-11-11）

### POST /material/upload-success

私有部署只接受当前账户 `userid/uploadmaterial/` 下的素材桶对象。试用与付费账户均须通过服务端 HEAD 取得真实大小，失败不以客户端大小结算；文件地址使用配置的存储端点生成，不保留回调提交的任意主机名。仅更新该账户仍处于 preuploading 的记录；取消/删除后到达的完成回调不能复活素材，会清理本次晚到的预留。已完成记录的重复回调不清空已有用量。

### POST /material/:materialId/replace

沿用管理认证和素材归属检查。响应仍含 targetKey、tempKey、maxFileSize、upload；私有部署的 upload 改为 `provider: "rustfs"` 的有界 POST 凭证（bucket、dir、endpoint、postPolicy.url/fields 等），不返回存储长期秘密或伪造 STS。临时前缀含素材 ID 与随机标识，文件扩展名跟随原对象；试用上限为 100 MiB 与素材类型上限中的较小值。原非试用云端 STS 结构保留。后台按 provider 选择上传器，存储拒绝时不调用成功完成流程。

### POST /material/:materialId/replace-success 与 replace-cancel

完成参数仍为 tempKey、fileName、fileSize；私有部署以临时对象 HEAD 为准，先校验归属、临时路径与大小，再使用内部 S3 CopyObject 覆盖原 key，保留对象元数据与原 URL，最后清理临时对象。取消仅清理通过归属/路径校验的临时对象，不覆盖原对象。

试用复制前保留 max(旧大小, 新大小) 的源文件逻辑用量；复制失败恢复旧用量，成功按新大小结算。TrialService.releaseUpload 新增可选 keepBytes（缺省 0），在既有状态行锁中只能减少预留，过期后仍可清理/结算；原两参数调用继续释放全部。没有新增表或 DDL。对象复制与数据库元信息更新不是跨系统原子事务，真实存储故障及并发替换仍需集成验证。

### 对象地址与编码

HTTP(S) 地址逐段解码一次后交给 S3 SDK；`bucket/key` 原始引用不做 URL 解码。生成外部地址时逐段编码一次，支持中文、西语、空格、百分号、井号和问号文件名；literal `%2F` 保持为文件名，不变成路径分隔符。拒绝空段、目录穿越、编码斜杠/反斜杠与控制字符。Express 已解码的媒体通配路径先逐段重编码再核验，避免二次解码。配置端点和服务端签名仍限定上游，不根据提交的主机发起任意请求。

### 真实存储验证（2026-11-11）

本机隔离 RustFS 1.0.1 的 opt-in 集成 `test/integration/rustfs-storage.spec.ts` 已7/7通过，实际验证有界 POST、100 MiB/超1字节、越权前缀、过期/篡改授权、特殊文件名、匿名403、签名Range和保留元数据的稳定key替换/清理。未连接生产；尚不能作为完整业务鉴权、S3/数据库并发事务或手机发布闭环的证据。运行与隔离要求见仓库 `docs/local-development.md`。

## 分享链接、素材授权与子账号续修（2026-11-11）

- 私有部署的视频观看域与 Watch 应用地址相同时，保留配置的 HTTP/HTTPS、端口和子路径，不再强制改成 HTTPS。独立视频域与自定义域的原有解析保留。视频列表的自定义域查询失败时回退到默认观看地址；素材未配置观看地址时返回空 shareUrl，避免生成误指向管理站的 `/material/:id` 相对链接。返回字段和认证要求不变。
- 私有素材凭证显式传入类型时，签名 POST policy 的大小上限与响应 maxFileSize 一致；试用取类型限制与剩余单文件额度中的较小值。无类型请求保留既有响应结构。带类型和不带类型的凭证都按当前资源所属主账户 ccUserId 授权，不能混用登录身份 userid。此处只收紧新授权，不修改已存文件。
- 子账号新建及修改密码均复用主账号的新密码规则：8–20 字符，必须同时包含数字、大写及小写字母。创建必须提供密码；修改时省略 password 表示不改密码，显式传空串仍校验失败。原有账号登录、观看密码和密码存储算法不变；后台输入上限与六语言提示同步为20位。
- 替代影响检查覆盖 ViewUrlService→视频/素材列表调用方、CosController→CosService→RustfsProvider，以及子账号表单→创建/修改 DTO→UserChildrenService。没有新增表、DDL、权限或接口路径；本地专项与构建结果见整改记录，生产未发布。

## 素材上传状态竞争续修（2026-11-12）

- `POST /material/upload-fail`、完成回调中的大小拒绝以及 worker 超时处理，均以主账户归属和 `status=preuploading` 为条件原子更新为 error；未命中不覆盖 success/deleted，也不释放成功文件的试用用量。成功结束上传失败流程后才释放对应上传预留，并移除心跳。超时拒绝和超限拒绝此前遗留的预留也纳入该清理。
- `POST /material/cancel-upload` 逐个确认仍处于 preuploading/error 的记录已改为 deleted，才释放该记录的预留。批次中已经完成的记录不受影响；若所有候选都在读写间完成或被其他请求处理，返回原有 fail 包装，不再报告取消成功。完成回调原有条件更新仍保留，取消优先完成后不能被晚到回调复活。
- worker 只处理含非空字符串 userId/materialId 的有效心跳项，丢弃无效项；重复超时或失败回调只有取得状态转换的一方执行清理。没有新增表或 DDL。状态更新、试用账本与 Redis 仍为不同操作；本轮测试验证指定竞争交错，不将其视为跨系统故障恢复或完整端到端验收。
- 非视频素材删除落库后释放以 materialId 登记的源文件逻辑用量；引用确认未通过或落库失败时不释放。已删记录的重试可再次执行幂等账本清理。视频素材库记录删除不释放视频源文件用量，移入回收站仍计入空间；彻底删除的清理队列处理源文件用量，以 videoPoolId 释放成功后才确认移除队列项，账本失败保留队列项供重试。未增加物理对象删除或自动扫描历史用量的行为，QR数、转码次数、扫描次数不随删除回退。
- 独立 WorkerModule 显式导入全局 TrialModule，供 EncoderService 的必需依赖及素材超时清理使用。装配测试使用实际 TrialModule 与仓储替身验证 Nest 解析；不将该测试或编译通过称为真实数据库/Redis环境下完整 worker 启动验收。

## 空间统计与专栏订阅续修（2026-11-12）

- 素材上传/替换/删除及视频删除使用的SpaceStatManager.updateSpaceStat改为单条MySQL INSERT ... ON DUPLICATE KEY UPDATE，依赖既有(userid, indate)复合主键原子累加。源文件字节及视频数均使用传入增量；非视频素材传0时不增加视频数，新建记录的登录次数为0，已有登录次数和status不被空间更新覆盖。不重算历史数据，不修改表结构。参数化DML参考见db/space-stat-atomic-update.sql。
- POST /video-column/:rid/subscribe的ViewerAuthGuard原本已有拉黑检查；现在服务层在幂等返回、手机号合并和订阅落库前也调用同一检查，覆盖直接服务调用。拉黑时仍为既有403及VIEWER_BLOCKED_MESSAGE；不修改认证方式、响应字段或对正常游客的公开观看要求。该改动不代表线上扫码闭环已验收。
- 新增隔离MySQL集成测试验证40个并发增量、NULL计数、租户隔离、已有字段保留和首条删除负增量；运行须显式QRVEO_SPACE_MYSQL_TEST=1且核对127.0.0.1:23306及专用临时数据目录。新测试仅创建/删除自己随机命名的测试schema，拒绝其他服务器。专项结果及剩余门槛见仓库整改记录。

## 支付确认、套餐事务与账号归属（2026-11-12）

- `GET /billing/checkout/:sessionId/status`继续要求ManageAuthGuard，现在先解析当前账号并核对本地Stripe订单归属，再查询Stripe。订单不存在或不属于当前账号均返回404；请求参数及成功响应字段不变。私有部署支付硬关闭保留。
- Webhook、状态查询及主动补偿共用handleCheckoutCompleted：先确认存在本地订单，再从Stripe获取最新Session；只接受结账complete且payment_status为paid/no_payment_required。外部source、Session ID或已提供的订单/用户/商品/套餐metadata不匹配时不发放。历史无metadata的Session仍须匹配本地订单，不能仅凭回跳参数升级。
- 发放在一笔MySQL事务内锁订单、锁用户、写套餐与available_traffic，最后标记订单paid。重复回调锁后检查pending；同一用户的不同订单也串行，避免丢失续费时长及金额累加。任意写入失败整笔回滚，后续补偿或Webhook可重试。cancelled/refunded/paid订单不会重新发放。Stripe API请求在事务外完成；Webhook验签保留，不再将原始事件正文写日志。
- default连接注册既有AvailableTraffic实体元数据，允许在同一事务中访问其配置数据库；未新增表或列。订单库与额度库必须在同一MySQL服务器，且参与表均为InnoDB、订单连接账号有两库权限。主机/端口/socket不一致、非MySQL或复制配置会在额度写入前拒绝，不退回跨连接非事务写入。发布前执行db/billing-fulfillment-atomic.sql的只读检查；历史paid但实际未发放的订单需人工核对，不能自动重放。
- 隔离真实MySQL专项使用两个新建schema和两条连接、实际BillingService/PackageFulfillmentService/UserPackageService/TrialService；Stripe Session为测试替身，不联系Stripe或扣款。验证重复并发、跨库回滚、重试、同用户两笔订单、未付款及过期试用恢复，保留试用用量。仅为本地事务验证，不代表真实支付沙盒或生产恢复验收完成。

实现依据：[Stripe Checkout履约文档](https://docs.stripe.com/checkout/fulfillment.md?ui=full-page)要求核对payment_status并处理重复及并发调用。

## 概览视频二维码

概览的免登录二维码通过 `POST /media/overview-video-share` 创建只允许写入单个视频对象的 RustFS 上传凭证。请求包含 `name`、`mime` 和 `size`，成功响应包含 `id` 和 `upload`（`url`、`fields`）。单个文件可达 512 MiB，上传凭证有效期为 15 分钟。

`GET /media/overview-video-share/:id` 在视频上传完成后返回名称、类型和大小。`GET` 和 `HEAD /media/overview-video-share/:id/source` 读取视频并支持 HTTP Range。持有链接即可在 7 天内观看。对象保存在私有桶，过期文件由 worker 清理。此接口用于概览二维码，视频管理继续使用原有的发布权限。
