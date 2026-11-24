# QRVidea 项目背景、修复成果与 Agent 交接

更新日期：2026-11-13（Asia/Shanghai）  
交接对象：接手 QRVidea 源码、生产整改与腾讯云 SCF 联调的 Agent  
源码根目录：`C:/Users/10349/Documents/GitHub/QRVidea`

> 本文汇总本会话已经实施的代码修复、测试、部署和排查，并交代剩余工作。它不是“全部修复完成”或商业上线验收报告。文档中的用户确认、实际观察、本地测试和生产验收分别标注；不得相互替代。此次交接整理只新增本文，没有再次发布、切换编码器、修改业务代码或操作客户数据。

## 1. 接手先读：现在到哪一步了

1. **品牌已经确定为 QRVidea**，核心页面、默认标志、语言、邮件显示品牌与下载文件名等已经做过多轮统一。
2. 原整改计划共 **14 个一级事项**。按最近一次状态核对，**4 项基本修复、9 项部分完成、1 项由用户明确暂缓**。13 项已有代码或配置成果；“基本修复”也不等于全站、生产和手机验收全部完成。
3. 阶段性整改版本 **`prelaunch-20261112-r2` 已实际部署到生产**，包括官网、管理后台、观看页、播放器、API、受保护 HLS。不是只改了本地代码。
4. 线上上传原先被 Nginx 对三个桶路径的 `return 403` 阻断。协调网关、私有桶和受控媒体的修复已随上述版本发布；**真实视频上传→云端转码→发布→游客手机扫码闭环仍没有本会话的完整成功证据**。
5. SCF 已走通“**既有函数 + 定时拉取 + 短时预签名传输**”的方案，避免后端依赖子账号无法取得的 CAM API 密钥。新版函数和兼容 API 已发布，8 项变量由用户填写；云端 `preflight` 已实际返回 `ready`。
6. 用户随后回复过 **“已切换”**，并明确表示 **“我已完成云函数的部署”**。但之后 SSH 复用失效，尚未独立读到激活成功日志，也未核验用户后来是否启用了定时器。应记录为：**用户确认切换完成，实际运行开关与视频任务待复核**，不能重新当成尚未执行而盲目再部署。
7. 最新保留的后端全量结果（排除 integration）：**254 组通过、16 组失败；2058 项通过、4 项失败、1 项原有跳过，共 2063 项**。16 个失败组包含 2 组的 4 个失败断言及 14 组无法加载；不能只报“剩 4 项”。旧的“49 组、116 项失败”已经过时。
8. 2026-11-13 最近一次公开 HTTP 核对发现 **`/favicon.ico` 返回 502**；品牌 SVG、官网、后台、法律页和播放器脚本的抽查正常。这是明确待查问题，本文没有将其写成已修复。

### 证据口径

| 标记 | 含义 | 不能推导出的结论 |
|---|---|---|
| 代码已改 | 当前源码有实现及相应差异 | 不代表运行环境已经加载 |
| 本地验证 | 构建、专项、隔离服务或浏览器仿真通过 | 不代表生产存储、真实支付、手机通过 |
| 生产已观察 | 读取过真实发布日志、控制台结果或公开响应 | 仅覆盖所观察范围 |
| 用户确认 | 用户报告已执行、已保存、已切换 | 需要日志或业务行为补足独立验证 |
| 待验收 | 仍缺链路、设备、业务或审核证据 | 不得算作完成 |

## 2. 项目背景与业务边界

### 2.1 产品是什么

QRVidea 是面向墨西哥市场的多媒体二维码管理产品。主要业务是：商家上传视频或其他素材，在后台管理并发布内容，生成可供顾客扫描的业务二维码；顾客通过公开观看页查看视频、图片、音频、PDF、相册、专栏或自定义聚合页面。配套能力包含二维码样式、观众与白名单、统计、团队/子账号、试用、套餐及升级。

核心业务链路：

```text
商家登录/免注册试用
  → 上传源文件并确认真实对象
  → 创建转码任务、预留/结算额度
  → FFmpeg 生成 MP4/HLS/封面
  → 上传私有存储、后端核验并更新视频状态
  → 按现有审核/发布流程发布
  → 登记二维码（首次成功登记开始试用计时）
  → 顾客扫码进入公开观看页
  → 检查发布/密码/试用/资源授权
  → 读取受控媒体并播放
```

- 游客访问已公开发布内容不应被要求登录商家的管理账号；观看密码、白名单等业务限制仍应有效。
- 平台级运营/线索管理与普通 SaaS 租户后台保持不同权限边界。
- 实际业务二维码必须指向可访问内容并进行扫码测试，营销装饰二维码不能当成业务二维码。
- 主要目标是移动端功能可用。尚未完成的真机验收不能用桌面截图或触摸仿真替代。

### 2.2 品牌与语言

- 正式显示品牌：**QRVidea**。历史名称包括 QRveo、QRVeo、QRvideo，不再用于新的默认对外显示。
- 用户原始标志：`C:/Users/10349/广告素材/墨西哥出海/QRVidea品牌标志设计.png`，深绿与橙色。当前处理保留原图，用 SVG 包装及视口显示完整字标或图形，没有重新绘制标志。
- 面向墨西哥，默认对外语言为西班牙语，HTML 采用 `es-MX`。已有语言包的技术文件名可以仍是 `es_ES.json`；不要为显示区域设置机械重命名全部标识。
- **保留用户显式选择的其他语言**。已登录页面显示中文本身不能证明默认语言修复失败，需要用无历史偏好的会话复核。
- 历史域名 `qrveo.com`、邮箱、数据库键、桶名、兼容环境变量与技术标识不随品牌批量替换。
- 客户自定义图标、页脚、工作区名称不应被默认品牌覆盖。

### 2.3 源码模块与技术栈

| 模块 | 绝对目录 | 职责 |
|---|---|---|
| 官网 A | `C:/Users/10349/Documents/GitHub/QRVidea/apps/a-site/app` | Python 服务、HTML/JS、营销与帮助页面、部分 React 微应用；旧账号入口已迁走 |
| 管理后台 | `C:/Users/10349/Documents/GitHub/QRVidea/apps/b-admin` | Vue/Vite，多语言、上传、视频/素材/二维码/账户管理 |
| 公开观看页 | `C:/Users/10349/Documents/GitHub/QRVidea/apps/b-watch` | Nuxt，公开观看、密码页、相册/专栏等 |
| API | `C:/Users/10349/Documents/GitHub/QRVidea/services/api` | NestJS/TypeScript，认证、租户、试用、存储、转码、计费 |
| 播放器 | `C:/Users/10349/Documents/GitHub/QRVidea/services/player` | 独立 JS/TS 播放器，MP4/HLS、进度与密码状态 |
| 旧编码模块 | `C:/Users/10349/Documents/GitHub/QRVidea/services/encoder-worker` | 原 Docker FFmpeg Worker，保留源码和兼容路径 |
| 新云函数 | `C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder` | Node.js 事件函数，调用现有 FFmpeg Layer |
| 运行与发布配置 | `C:/Users/10349/Documents/GitHub/QRVidea/deploy` | Docker、Nginx、阶段发布、SCF 发布/回滚脚本 |

数据库/基础设施为 MySQL、Redis、RustFS（S3 兼容对象存储）、Nginx。转码迁移只是把重型 FFmpeg 编码交给 SCF；网站、API、数据库、Redis、存储和受保护播放服务仍在服务器 Docker 环境中，并非全项目无服务器化。

## 3. 已由用户确认的业务规则

这些决定已经获得用户答复，接手时不要重复询问或擅自改回旧规则。

### 3.1 密码

- 新建/修改/重置密码统一 **8–20 字符，至少一个数字、一个大写字母、一个小写字母**。
- 普通注册、转正、改密、重置、子账号创建/修改已对齐。
- 既有账户登录和内容观看密码不额外提高复杂度，避免旧账号或内容被锁死。

### 3.2 体验试用

| 项目 | 已确认规则 |
|---|---|
| 起算 | 首个二维码成功登记时，以服务器时间开始 14×24 小时 |
| 二维码 | 累计 3 个 |
| 空间 | 500 MiB，接受的源文件逻辑用量，含预留 |
| 单文件 | 最大 100 MiB |
| 单视频时长 | 最大 180 秒（3 分钟） |
| 转码 | 累计 6 个视频任务；同任务重试及多码率不重复扣次 |
| 扫描 | 累计 1000 次 Watch HTML 入口请求 |
| 到期 | 暂停公开访问，禁止新建、上传、转码；保留文件 |
| 恢复 | 有效付费套餐生效后恢复，注册不等于付费 |
| 账号范围 | 同账号只获得一次；子账号使用所属主账号额度 |

计量细节：

- 上传、刷新、登录、注册转正不重置期限。
- 同一视频的不同展示 ID、样式及重复下载二维码不重复计码；删除不退还二维码数或转码次数。
- 打开二维码预览登记不等于物理打印次数。
- 500 MiB **不是全 RustFS 物理容量**：多码率、封面、遗留/临时对象另需容量管理与清理。
- 扫描数不是独立访客：刷新/机器人也可能计数，媒体、Range 和静态资源不重复计数；第 1000 次已接受访问可继续读取其播放数据。
- 到期不能撤回已经下载或缓冲的字节，不能承诺立即终止已有直传策略或正在执行的转码。
- 状态写入既有 `user_config_item`，键 `qrveo.trial.v1`；不要删除/重置状态行作为故障恢复手段。

### 3.3 其他已确认事项

- “视频拖拽”指**播放进度拖动**。
- “压缩改回静态资源”含义尚不明确，用户明确说**先不管**。它与 HTTP gzip 不同，不擅自改资源交付架构。
- 法律页运营者信息：姓名 `zizhouzhang`；所提供地址 `China Foshan`；联系邮箱 `videa@qrveo.com`。这是用户提供资料，不等于地址完整或法律文本已审核。
- 用户授权过阶段性上线、SCF 接入、上传合成测试视频和 computer-use。
- API 开发规范要求 GitNexus，但本会话无该工具；用户**已明确同意用调用链审计、影响清单和专项测试替代**。不要谎称已经运行 GitNexus，也不要再次为同一替代检查要求确认。

## 4. 原整改计划 14 项逐项交接

原始计划：`C:/Users/10349/广告素材/墨西哥出海/QRveo_上线前质量整改与功能优化实施计划.md`。该文档是需求参考，执行权限以用户会话授权为准。

| 编号与问题 | 已做的修复 | 已有证据 | 状态 / 剩余 |
|---|---|---|---|
| 1 隐私与条款缺失 | 新增西语 `/privacy`、`/terms` 草稿，填写已确认信息，增加官网/登录/注册入口 | 本地真实 A 服务 200；390/768/1440 共六组路由视口检查；生产抽查 200 | **部分完成**：缺完整信息及正式审核 |
| 2 14 天试用 | 持久计量、首码起算、并发预留、到期拦截、付费恢复、主/子账号范围；前端同步真实额度 | 隔离真实 MySQL 事务、并发/幂等/回滚、到期恢复等通过；相关代码已发布 | **部分完成**：真实支付、生产存储及故障恢复联调未闭环 |
| 3 默认中文/多语言遗漏 | Admin、Watch、试用桥接默认西语；补核心业务和错误文案，保留显式语言选择 | 构建和多语言专项；公开 HTML 抽查 `es-MX` | **部分完成**：全页面、动态错误和手机逐页检查未完成 |
| 4 游客扫码被要求登录 | 校验平台 host/真实 owner；仅发布状态 60/61 可公开详情/验密；验密前隐藏媒体/PDF/缩略图；播放器不信任可伪造本地成功标记；增加受控媒体 | 公开权限、Nest HTTP、密码播放及 HLS 浏览器专项；生产匿名管理/裸私有媒体拒绝符合预期 | **部分完成**：真实上传→SCF→发布→物理手机游客扫码仍待验收 |
| 5 本地 URL/路径泄露 | 官网默认同源、观看链接和二维码视频身份归一、媒体地址归一；对齐端口/卷/环境；补签名桶根 POST 与对象代理 | YAML/端口/卷检查；真实隔离 Nginx 转发；生产阶段版本已发布 | **部分完成**：邮件、重置、二维码和实际媒体响应仍需逐条核对 |
| 6 HTTP 压缩 | 补 Player 文本 gzip/Vary，保留 Admin 已有压缩，不压缩视频 | 最近公网 GET 抽查官网、后台、法律页、播放器 JS 返回 gzip/Vary | **基本修复**：抽查不代替所有缓存/性能验收 |
| 7 favicon | Watch 图标跟随 `/watch/` base，保留客户图标；新品牌 SVG 与默认图标对齐 | 图标/base 测试与构建通过；生产多个 SVG 200/MIME 正确 | **部分完成**：2026-11-13 根 `/favicon.ico` 502，需定位 |
| 8 密码范围不统一 | 前后端统一 8–20、数字及大小写；包括子账号、重置生成器、Python 策略与六语言提示 | DTO/生成器/前端/Python 边界测试与构建 | **基本修复** |
| 9 全站品牌与文案不统一 | 官网/后台/观看/播放器统一默认 QRVidea 和原图；补默认页脚、邮件、帮助、下载名；试用表单改接真实流程 | 品牌哈希/资源定位/多语言/导航专项；生产品牌页面及 SVG 抽查 | **部分完成**：全站视觉、移动端、客户自定义内容与旧缓存还需复查 |
| 10 验证码中文/错误不稳定 | 统一 `CAPTCHA_*` 错误码、西语默认、前端六语言映射；保留原数值状态；修复嵌套 HTTP 错误解析 | Auth/守卫/错误解析专项 | **基本修复**：真实邮件/SMS 投递另验 |
| 11 返回/跳转回退西语 | 修复试用桥接默认中文、返回文案及 base 辅助路径；保留语言上下文 | Admin、Watch 相关专项 | **基本修复**：全站剩余遗漏纳入第 3/9 项 |
| 12 “压缩改回静态资源” | 没有擅自改变架构 | 用户明确暂缓 | **暂缓** |
| 13 首帧慢 | 旧 Worker 两条 MP4 输出加 `+faststart`；新 SCF 同样使用 faststart，HLS/关键帧按四秒生成 | 12 秒样片 moov 从 529672 移到 36，文件仍 534810 字节；隔离媒体验证 | **部分完成**：生产网络首帧、码率、音质与慢网数据未验 |
| 14 播放进度拖不动 | Pointer Events、夹取范围、释放/取消清理、键盘操作 | 真实构建 MP4/HLS：鼠标 75%→9 秒；Chromium 触摸仿真 60%→7.2 秒；Home/方向键通过 | **部分完成**：iOS/Android 实机与真实网络拖动待验 |

计数为 4 基本修复（6/8/10/11）、9 部分完成（1/2/3/4/5/7/9/13/14）、1 暂缓（12）。不要用测试通过率推算业务完成百分比。

## 5. 原计划之外一并修复的内容

### 5.1 媒体授权与租户安全

- 新增短期签名媒体代理，限制租户、资源、路径和时效；每次请求检查发布/撤回、密码指纹与试用。
- 支持 MP4 Range/HEAD、图片、PDF、HLS 清单与切片；管理预览与公开授权分开，到期仍可管理保留文件。
- 防止用相册封面授权升级为视频播放权限。
- 编辑器 HTML/CSS 和项目媒体地址受控改写，保存前验证并还原本人短期 URL，避免固化过期票据。
- 用户 HTML 使用不含 `allow-same-origin` 的 CSP sandbox；只给必要公开接口开放无凭证 CORS，不扩大管理接口权限。
- 三个业务桶私有；nginx-vod 内部门禁使用独立随机令牌，直连端口回环绑定。没有将桶公开读取来“解决 403”。

定位入口：

- [媒体权限服务](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/media/media-access.service.ts)
- [媒体控制器](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/media/media.controller.ts)
- [媒体票据](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/media/media-ticket.ts)
- [公开播放器 CORS](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/media/public-player-cors.ts)
- [API 试用与认证说明](C:/Users/10349/Documents/GitHub/QRVidea/services/api/docs/prelaunch-trial-and-auth.md)

### 5.2 上传、替换与用量生命周期

- 修复 XHR 字节发送完就显示“完成”的误导：最多 99%，必须存储及完成接口成功才显示 100%。403、取消、暂停、恢复不再误报完成；4xx 不盲目重试。
- 取消等待凭证后不再开始上传；混合图片/视频维持真实文件与预登记 ID 对应；窄屏表格在自身区域滚动。
- 修复中文、西语、空格、`%/#/?` 文件名的 URL/S3 签名、HEAD、预览、清理编码问题；保留桶、租户与路径穿越检查。
- 上传完成校验本人前缀与真实对象大小，只从预上传状态条件更新。取消/删除后晚到的完成回调不复活记录。
- 私有素材替换接入 RustFS 有界 POST、临时对象、S3 CopyObject 和清理，保持原 URL/二维码；预留较大用量、失败恢复、成功按新大小结算。
- 签名 policy 的真实大小上限与接口提示一致，取素材类型限制与试用限制较小值。
- 清理、删除、重试、独立 Worker 的额度释放和试用依赖接线已补齐；没有将 S3 与数据库描述成跨系统原子事务。
- 空间统计从“先读后 save”改成按既有复合键参数化原子累加，避免丢失并发增量、素材误计视频/登录数；不自动重算历史用量。

定位入口：

- [后台上传组件](C:/Users/10349/Documents/GitHub/QRVidea/apps/b-admin/src/components/upload-video/use-upload-video.ts)
- [RustFS 上传器](C:/Users/10349/Documents/GitHub/QRVidea/apps/b-admin/src/components/upload-video/rustfs-upload.ts)
- [素材替换适配](C:/Users/10349/Documents/GitHub/QRVidea/apps/b-admin/src/tools/material-replace-upload.ts)
- [素材业务服务](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/material/material.service.ts)
- [RustFS 存储实现](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/storage/rustfs.provider.ts)
- [试用服务](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/trial/trial.service.ts)
- [空间统计 DML 参考](C:/Users/10349/Documents/GitHub/QRVidea/services/api/db/space-stat-atomic-update.sql)

### 5.3 账号、页面和订阅权限

- 修复 `GET /auth/login/login-status` 未登录仍返回 `logged=true`：补实际管理守卫；缺失、过期、观看令牌拒绝，有效管理会话保留原续期契约。公开登录不加此守卫。
- 修复普通自定义页面列表用 query `userid` 覆盖会话账号的越权缺陷，始终按会话 `ccUserId` 查询。超管受独立守卫保护的全局列表保留按账号下钻。
- `assertAccountId` 扩展到页面详情、创建、更新、删除、发布、取消发布；空/全空格账号在访问仓储/对象/缓存前拒绝，防止 TypeORM 忽略空过滤。
- 取消发布原先漏掉 `denyIfNoWrite`，现复用主账号/操作员可写、其他子账号拒绝的既有规则。
- 专栏订阅服务在幂等返回及手机号合并前补拉黑检查；外层原本已有守卫，不夸称此前已证实公网绕过。

定位：[自定义页面服务](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/custom-page/custom-page.service.ts)、[页面控制器](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/custom-page/custom-page.controller.ts)、[认证目录](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/auth)。

### 5.4 支付、套餐履约与 SQL 交付

- 修复订单、用户套餐、额度跨服务更新可能部分成功的问题，支付路径传递同一个事务 EntityManager；跨 schema 只在同一 MySQL 实例及满足表引擎/权限条件时执行。
- 保留非支付默认套餐的原调用行为；拒绝不支持的跨主机/端口/socket/复制配置。
- 隔离真实 MySQL 验证 20 个并发回调仅履约一次、注入故障回滚后重试、同账号多笔购买不丢时长/金额、未付款禁用、到期升级恢复且保留用量。Stripe 为替身，没有真实扣款。
- **不按历史 paid 标记自动补发旧订单**；旧版本部分履约需逐笔核对。
- 非 private 部署补读取 Stripe 环境变量；private 继续关闭支付，没有改真实价格、填入真实密钥或启用生产付款。
- 补齐提醒日志、专栏外观、防录屏相关缺失 SQL 与精确忽略例外；不自动执行 ALTER、不重发旧提醒、不删除旧 payload。
- 本会话生产发布**没有执行 MySQL DDL**。只读前提检查和候选迁移脚本存在，不代表生产已经执行它们。

脚本目录：`C:/Users/10349/Documents/GitHub/QRVidea/services/api/db`，包括：

- [履约原子性前提核对](C:/Users/10349/Documents/GitHub/QRVidea/services/api/db/billing-fulfillment-atomic.sql)
- [提醒日志](C:/Users/10349/Documents/GitHub/QRVidea/services/api/db/notification-log.sql)
- [专栏外观](C:/Users/10349/Documents/GitHub/QRVidea/services/api/db/video-column-appearance-style.sql)
- [专栏防录屏](C:/Users/10349/Documents/GitHub/QRVidea/services/api/db/video-column-anti-record.sql)

### 5.5 CSV、西语与导入兼容

- 观众导出表头改为 `Teléfono / Alias / Nombre / Etiquetas`，文件名 `QRVidea_usuarios_YYYYMMDD.csv`，后台缺响应下载名时回退 `QRVidea_usuarios.csv`。
- 保留 UTF-8 BOM、租户/标签筛选、参数化查询、不分页导出、流式背压及错误处理。
- 使用已安装 `csv-stringify` 的 `escape_formulas` 防 10 类公式前缀，不修改数据库原始文本。
- 白名单导入兼容新增西语表头及旧中文模板；仅当去掉一个前导单引号后仍是有效国际号码才还原手机号，公式不能冒充号码。
- 实际 CSV 序列化→XLSX 解析→导入专项通过；没有声称所有受保护文本逐字无损往返。

定位：[观众控制器](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/viewer/viewer.controller.ts)、[白名单控制器](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/whitelist/whitelist.controller.ts)、[导出测试](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/viewer/viewer-export.service.spec.ts)。

### 5.6 其他品牌与测试维护

- 帮助助手、FAQ 动态标题、播放器底栏、二维码平台图标、默认邮件发件人、新工作区缺省名、下载前缀与启动说明已补 QRVidea。
- 播放器品牌原图独立静态交付，避免直接把约 1.4 MB 原图内联进 JS；发布播放器时必须带品牌静态文件。
- 修复多个旧测试的已删除依赖、旧构造参数、Redis 外连和源码形状断言，改测当前接口契约；没有为了绿色恢复 PCS、Apollo、旧小程序或第二套账户系统，没有新增 skip 掩盖失败。
- 播放器 data-report 的两项旧失败已整理为当前禁用插件和 API 地址来源契约，相关集合 16/16 通过。
- 旧官网部分测试仍调用已迁走的 `/api/register`，收到 410；不能为这些测试重新引入废弃账号系统。

## 6. 已实际发生的生产部署

### 6.1 生产环境定位

| 项目 | 已核实记录 / 使用方法 |
|---|---|
| 公网入口 | `https://videa.qrveo.com` |
| SSH | 用户自己的 WSL Ubuntu，Linux 用户 `user10349`，别名 `videa` |
| 服务器账号 | `videaadmin`；服务器地址历史记录 `43.153.37.18`，优先使用现有别名 |
| 主机 | TencentOS 3.1；Docker 26；生产脚本 Python 3.6 |
| 应用项目 | `qrvidea_monorepo` |
| 基础项目 / 网络 | `qrvidea_exp2gb` / `qrvidea_exp2gb_experiment` |
| RustFS 内网 | `http://rustfs:9000` |
| RustFS 宿主回环 | `127.0.0.1:43900`，不是未经核实的 30900 |
| API 回环健康 | `127.0.0.1:43115`；公网健康限制返回 400 不等于故障 |
| 三个私有桶 | `vod-upload`、`vod-mp4`、`vod-material` |

生产机历史约 2 GiB 内存、无 swap，阶段发布后可用约 302 MiB、磁盘约 31 GiB，是当时快照。**不要在现网并行构建整套项目**，也不要把此快照当当前容量保证。

### 6.2 部署时间线与证据边界

| 阶段 | 事实 | 证据 / 限制 |
|---|---|---|
| `prelaunch-20261112-r1` | 首次发布因 Docker 空值比较及启动瞬间连接重置的重试问题失败，实际回滚恢复旧服务 | r1 状态可能仍 PREPARED；不能删除备份或仅凭状态文件判断未运行过 |
| `prelaunch-20261112-r2` | 修复脚本并通过生产 8 项回归后，六个活动应用协调发布成功 | `DEPLOYED_PARTIAL`；保留数据卷、许可证、域名、数据库；9 项服务器和 11 项外部检查 |
| `scf-20261112-r1` | SCF 回调与播放兼容 API 发布 | 实际读到 `API_STAGED`；仅 API 替换，其他容器未变；当时仍 legacy |
| `scf-pull-20261112-r1` 接口 | 拉取、预签名及幂等接口发布 | 实际读到 `API_STAGED`、`PULL_API_STAGED`、`FUNCTION_CONFIG_READY`；文件摘要及生产 12 项脚本测试通过 |
| 新函数与变量 | 八文件正式 ZIP 部署、变量由用户保存，实际云端 preflight 成功 | 控制台观察及真实 RequestId，见下文；不是完整转码验收 |
| `activate-pull.py enable` | 用户执行并回复“已切换”，之后称部署完成 | 尚未独立读取激活日志；下一 Agent 先核对，不盲目重复 enable |

主要服务器目录：

```text
/home/videaadmin/apps/qrvidea/
  incoming/prelaunch-20261112-r1/
  incoming/prelaunch-20261112-r2/
  releases/prelaunch-20261112-r2/            # state.json、backup 等
  incoming/scf-20261112-r1/
  releases/scf-20261112-r1/
  incoming/scf-pull-20261112-r1/             # stage-pull.log、activate-pull.log
  releases/scf-pull-20261112-r1/             # 激活/回滚状态，部分仅 root 可读
```

- 阶段性发布在本地构建后，核对基础 RootFS、运行配置及依赖，再上传运行产物离线组装；没有在生产联网 npm install 或全套编译。
- 保存了新鲜 MySQL dump、官网数据卷、Nginx 与桶策略备份，旧镜像保留。归档检查不等于已演练全库恢复。
- 官网启动仍可能执行自身 SQLite 初始化，已提前备份；这不同于 MySQL DDL。
- 初始发布时 Worker 和 encoder-worker 均未运行；没有把启动 Docker 编码器当作 SCF 失败的自动兜底。
- 新 API 后续发布过多轮，**不能直接套用最早 r2 全站回滚命令**覆盖最新回调/任务接口。应按当前运行层和状态选择回滚范围；不得恢复数据库覆盖新客户数据。

### 6.3 最近一次公开 HTTP 观察（2026-11-13）

| 路径 | 实际结果 |
|---|---|
| `/`、`/app/`、`/privacy`、`/terms` | 200，抽样 HTML `es-MX`，gzip，`Vary: Accept-Encoding` |
| `/qrvidea.svg`、`/app/images/qrvidea.svg`、`/watch/qrvidea.svg` | 200，`image/svg+xml` |
| `/player/vod-player.min.js` | 200，JavaScript MIME，gzip/Vary，缓存约 3600 秒 |
| `/favicon.ico` | **502**，带 cache-buster 再测仍 502；根因未查 |

官网/法律页当时 `no-store`，后台品牌 SVG 约七天缓存，Watch SVG `no-cache`。这是抽样，不是缓存/CDN/全部设备验收。

已有机器收据：[阶段发布公开检查](C:/Users/10349/Documents/GitHub/QRVidea/deploy/prelaunch-20261112/public-verification.json)、[第一轮 SCF API 公开检查](C:/Users/10349/Documents/GitHub/QRVidea/deploy/scf/public-verification.json)。11 月 13 日该次 HTTP 抽查来自会话工具结果，没有另存同名收据，勿冒称收据覆盖了该次检查。

## 7. SCF 接入方案与现状

### 7.1 账号权限问题如何解决

用户是腾讯云子账号，无权查看/创建 API 密钥，暂时无法联系管理员。旧“后台直接 Invoke 现有函数”的模式因此受阻。

实际采用：

```text
网站/API 接受上传并将任务写入 Redis
  → 既有 SCF 的每分钟 Timer 唤醒
  → 函数用业务 HMAC 认证向 API 领取一项任务
  → API 为该任务源对象及输出路径签发短时 GET/PUT URL
  → 函数下载 → FFprobe → FFmpeg → 上传
  → HMAC 心跳/结果回调
  → API HEAD 核验对象并更新状态
  → 走既有审核和发布流程
```

- **推荐是 `pull + presigned`**：后端不用 CAM Invoke 密钥，函数不用 RustFS 长期 AccessKey/SecretKey，也不需新函数 URL 或公网匿名调用入口。
- 业务 HMAC 回调密钥不等于腾讯云 SecretKey，必须与 API 现有值一致，不得重新生成一边。
- 保留 `invoke`、直接 S3 的兼容实现，但它们不是当前推荐部署前提。
- 曾尝试创建 RustFS 专用身份，准备脚本在 aliases 阶段未成功；不能说已完成。当前预签名方案不依赖该身份，不要继续把其作为阻塞。
- 早期用户报告无 Timer 权限，后来 computer-use 已实际创建 QRVidea 自己的 Timer；以实际结果为准。控制台附带 `cfs:DescribeCfsServiceStatus` 拒绝提示，本方案不使用 CFS，变量保存及预检已成功，不能把提示直接视为核心接入失败。

### 7.2 既有函数配置

| 配置 | 当前采用值 |
|---|---|
| 函数名 | `videa-hls-transcode-v2` |
| 地域 | 硅谷，实际地域标识 **`na-siliconvalley`**；不是早期用户填写的 `ap-siliconvalley` |
| 命名空间 | `default` |
| 运行时 | Node.js 18.15 |
| 执行方法 | **`index.main_handler`** |
| 内存 / 超时 | 3072 MB / 7200 秒 |
| Layer | 保留现有 `/opt/bin/ffmpeg`、`/opt/bin/ffprobe` |
| 自己的 Timer | `qrvidea-transcoder-poll-1m`，Cron `0 */1 * * * * *`（七段） |
| Timer 状态 | 本会话最后独立观察为关闭；用户之后是否开启需复核 |
| 函数 URL | 当前方案无需添加 |

旧成功参考函数 **`qrveo-mx-encoder-20261108`**、入口 `pull.main_handler` 只供学习参考。用户明确没有授权占用它的业务，**不要修改它或它已有的定时器**。

### 7.3 当前正式产物

| 产物 | 信息 |
|---|---|
| [八文件 ZIP](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip) | 10492 字节；SHA-256 `2db636c2987a09c34b7ca8a0b76c8d785e61a0877798eb53b6b3985735a14d63` |
| [在线编辑器单文件版](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/artifacts/index.single.js) | 26596 字节；粘到根 `index.js`，同一入口 |
| [变量模板](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/presigned.env.example) | 八项，无真实密钥 |
| API 产物目录 | `C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/artifacts/api-pull-release`；约 1.3 MB、1434 个编译文件 |

ZIP 结构：

```text
index.js
package.json
lib/
  http.js
  process.js
  protocol.js
  s3.js
  pull.js
  presigned.js
```

没有运行时第三方 npm 依赖，包不含 env、凭证、FFmpeg 二进制、测试和 node_modules。只复制多文件版 `index.js` 到没有 `lib` 的控制台目录会失败；在线粘贴应使用单文件版。此前 Entryfile 未找到及旧 CloudStudio 工作区覆盖问题已处理，不应重新发布旧工作区。

### 7.4 云函数环境变量（变量名及用途；不包含实际密钥）

| 变量 | 推荐值 / 用途 |
|---|---|
| `QRVIDEA_STORAGE_MODE` | `presigned`，由 API 签名传输 |
| `QRVIDEA_CALLBACK_BASE_URL` | `https://videa.qrveo.com`，后端公网 HTTPS 基址 |
| `QRVIDEA_CALLBACK_SECRET` | 必须与 API 现有 `SCF_CALLBACK_SECRET` 相同；只在用户终端/受限文件/控制台填写 |
| `QRVIDEA_TEMP_DIR` | `/tmp`，每任务独立临时目录 |
| `QRVIDEA_MAX_INPUT_BYTES` | `104857600`，函数源文件防护上限 100 MiB |
| `QRVIDEA_MAX_DURATION_SECONDS` | `3600`，函数总体时长防护上限；**试用仍由 API 限制 180 秒** |
| `QRVIDEA_MAX_EXECUTION_SECONDS` | `6900`，给失败回调及清理留余量 |
| `QRVIDEA_FFMPEG_THREADS` | `2` |

API 激活目标：`VOD_ENCODER_BACKEND=scf`、`SCF_DISPATCH_MODE=pull`、`SCF_MAX_CONCURRENT=1`、`ENCODER_ENABLED=true`。函数侧采用 `QRVIDEA_*`，避免腾讯云保留的 `SCF_*` 前缀；API 自身的 `SCF_*` 配置不受此限制。

用户已自行导入并保存八项变量。服务器导出文件位于：

```text
/home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1/private/function.env
```

它含密钥，不要 cat 到工具输出、聊天、交接文档或普通日志；也不要打开含值页面截图。部署脚本保留旧回调密钥，导出文件采用受限权限及拒绝覆盖策略。

### 7.5 异步、幂等、失败处理与安全机制

- API 明确选择编码后端，不在 SCF 异常时偷偷回落到重型 Docker。
- Redis 持久状态机覆盖 queued/invoking/running/applying/succeeded/failing/failed，保留租约、CAS 和全局并发槽，不只是进程内队列。
- 拉取 requestId 与任务/并发槽原子登记，同请求丢失响应重试返回同任务，映射约 600 秒；领取执行有期限。
- 通过 jobId/dispatchId/executionId 栅栏拒绝旧执行、跨任务、伪造和过期回调；HMAC 带时间戳及签名。
- 心跳约 20 秒；函数超时/强杀可由租约恢复；失败最多三次尝试。
- 结果先持久保存，再进行可重放的对象核验与数据库赋值，数据库故障后可恢复；重复完成不重复扣额度，不覆盖已经审核/发布的状态。
- `POST /backend-api/vod/encoder/scf-pull` 领取；`POST /backend-api/vod/encoder/scf-callback` 承接回调及传输协议。无认证应拒绝，而不是开放给公网任意人调用。
- 预签名默认约 600 秒，绑定当前任务/执行的源 key、输出路径与 Content-Length，按需获取；HTTPS 同源约束，拒绝带用户名密码、片段、跳转和越界对象。
- API 使用独立公网 S3 签名客户端并按需要计算校验和，避免空正文 CRC32 与实际上传不匹配。
- 输出示例：`{owner}/{videoId}/scf/{jobId}/{executionId}/...`，包括 MP4、`index.m3u8`、`cover.jpg`、`seg-00000.ts`。分片先于清单上传，源文件保留，临时目录清理。
- MP4 为 H.264/AAC、faststart，分辨率为偶数、不向上放大；API 给出多码率，HLS 与强制关键帧为四秒；无音轨输入保持无音轨。

代码入口：

- [SCF 调度客户端](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/encoder/scf.client.ts)
- [状态机/拉取/传输/回调](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/encoder/scf-transcode.service.ts)
- [协议与类型](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/encoder/scf.protocol.ts)
- [SCF HTTP 控制器](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/encoder/scf.controller.ts)
- [原编码服务的接入与结果应用](C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/encoder/encoder.service.ts)
- [函数入口](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/index.js)
- [函数库](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/lib)

### 7.6 云端实际验证到了什么

- 已独立观察新 ZIP 部署成功、函数绿色正常；重新加载工作区后看到 `storageMode` 和四秒 HLS 新代码，控制台修改时间为 2026-11-12 20:20:25。
- 初次预检 RequestId `703c7820-29b7-47ab-9937-9c267ac63ce0` 因缺少基址失败；不能把该旧失败当现在状态。
- 用户保存变量后，真实成功预检 RequestId：**`0be047c4-9810-4335-9050-1fb6dd739c11`**。
- 返回 `status=ready`、Node `v18.15.0`，FFmpeg `N-47683-g0e8eb07980-static`（2018），FFprobe `N-66595-gc2b38619c0-static`（2023），`tempFreeBytes=542113792`，执行约 36 ms，内存约 13.094 MB。
- 这证明变量、入口、现有 Layer 可执行和当时临时盘可读，**不证明公网读写、所有编解码器、7200 秒任务或真实 HLS 播放通过**。3072 MB 内存不等于同样大的 `/tmp`，当前约 517 MiB 临时可用空间必须纳入真实视频测试。
- 用户完成过网站登录，本会话见到后台会话；随后未提交新的真实视频任务。该登录现在可能过期，接手时重新观察。

## 8. 测试与构建：哪些结果可复用

### 8.1 最新后端全量

结果文件：[api-pull-tests.json](C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder/artifacts/api-pull-tests.json)，同目录 `api-pull-tests.log` 为日志。本文整理时重新解析过 JSON，统计如下：

| 指标 | 数量 |
|---|---:|
| 总测试组 | 270 |
| 通过 / 失败组 | 254 / 16 |
| 总测试项 | 2063 |
| 通过 / 失败 / 原有跳过项 | 2058 / 4 / 1 |

实际失败断言：

1. `viewer-real-name.helper.spec.ts`：敏感词命中应返回 message/badwords，当前 helper 直接返回 null，1 项。**功能未恢复，不要删安全断言凑通过。**
2. `pending-package-main-info.util.spec.ts`：main-info、提醒、支付上下文对旧待生效套餐接线的 3 项源码契约。应先确定当前业务契约，不为它复活已删除 PCS。

另有 14 组无法加载（路径均相对 API 根，但下面给出完整定位）：

```text
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/material/material.service.replace.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/auth/auth.session-refresh.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/auth/auth.service.applet-token.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/notification/notification.service.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/notification/notification.applet-config.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/notification/expire-day-alignment.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/test/unit/payment-code-untouched.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/test/unit/apollo-applet-keys.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/viewer/viewer-real-name.service.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/whitelist/whitelist-real-name.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/user/seed-packagetype-mexico.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/resource-check/user-resource-available-service.batch.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/resource-check/single-api-untouched.spec.ts
C:/Users/10349/Documents/GitHub/QRVidea/services/api/src/custom-page/custom-page.service.spec.ts
```

原因涉及已移除模块/旧注入依赖、旧 Git 基线、已删除入口、旧 seed 等；需逐组恢复有价值的当前覆盖，不把加载失败概括成全部只是无害旧测试。

### 8.2 已完成的专项（集合有交集，不累加）

| 验证 | 结果与范围 |
|---|---|
| 函数源码 / 隔离单文件 | 各 16/16；行为、pull、presigned 协议及失败清理 |
| 最新 API SCF 五组专项 | 20 项通过，含协议、准备、签名传输、真实预签名与 HEAD |
| 隔离真实 Redis 7 | 最新 10/10；跨副本、并发、丢失响应、幂等、重启、执行栅栏、租约、三次失败、大积压 |
| 旧阶段隔离真实 FFmpeg/RustFS | 带音轨、无音轨各 7 秒两档成功，HLS/封面/回调/清理检查；使用本机 FFmpeg，**不是实际腾讯 Layer 完整转码** |
| 真实 RustFS 存储 | 7/7；特殊文件名、匿名 403、越权/篡改拒绝、100 MiB 边界、替换/清理；不经过生产网关 |
| 隔离 MySQL | 试用事务 5 项；后续支付/SQL/试用/空间四组 14 项通过，包含前述试用，不重复计数 |
| API/独立 worker | 最新预签名版本构建通过 |
| Admin / Watch / Player | private/播放器构建通过；Admin 仍有 4 个既有警告；品牌、语言、上传、密码、拖动等专项已记录 |
| 发布脚本 | pull 接口发布 12 项、激活 5 项同时通过本机与生产 Python 3.6；早期 r2 回归 8 项 |
| 浏览器 | 法律页多视口、上传 403 反馈、构建播放器验密/拖动、沙盒公开 CORS；不等于实际手机 |

历史多轮数量与日志见下方整改记录。不能把某次专项绿色说成全量全绿，也不能累计重叠用例冒充新增覆盖。

### 8.3 可重复执行的窄范围命令

下面只作为接手命令说明，本次写文档没有重新执行这些测试。先检查模块自己的规范、依赖与环境。

```powershell
Set-Location C:/Users/10349/Documents/GitHub/QRVidea/services/scf-transcoder
npm --node-options= test
node scripts/test-console.js

Set-Location C:/Users/10349/Documents/GitHub/QRVidea/services/api
npm --node-options= run build
npm --node-options= test -- --testPathIgnorePatterns=integration --runInBand
```

`--node-options=` 用于当前 Windows npm 配置兼容，避免 `${PWD}` 被误解释。真实 Redis 集成只允许隔离本机测试服务 `127.0.0.1:16379`，不可指向生产。真实 MySQL 曾使用 `127.0.0.1:23306`，RustFS 曾使用 `127.0.0.1:19000`；不要占用或停止既有 3306/6379 服务。

本会话隔离服务结束后已停止自身测试容器/服务，最近一次 Redis 测试后 Docker Desktop 已恢复关闭。它启动时可能自动恢复其他已有容器，后续 Agent 需观察，不能为了测试误停客户原服务。

## 9. 接手后的执行优先级与验收条件

### 优先 1：复核 SCF 的实际运行状态，不重复发布

1. 观察现有函数代码、入口、Timer 状态与近期日志，不改旧参考函数。
2. SSH 可用后先读取 `activate-pull.log`，确认是否有实际 `SCF_PULL_ENABLED`；必要时在用户终端核对受限 activation-state，只输出脱敏状态，不输出 Env。
3. 检查 API 健康、当前镜像是否为 `qrvidea/api:scf-pull-20261112-r1`、非 API 容器未被误改、旧编码 Worker 是否仍未运行。
4. 先手动事件 `{"operation":"pull"}` 验证空队列 `idle`，确认函数可达后端且业务签名一致。preflight 不包含这一步。
5. 用户确认已切换，但如日志不符，先查失败/回滚原因；存在激活状态文件时脚本会拒绝重复 enable，不能删除文件绕过。

### 优先 2：真实测试视频闭环

已有获用户授权的合成样片：

```text
C:/Users/10349/Documents/GitHub/QRVidea/.playwright-mcp/qrveo-test-12s.mp4
大小 534810 字节
SHA-256 fb8bcf6085823f8089d70cacf6d75880f6f24f03e48ea6a36a2de2abf8245d12
```

建议先小样片手动拉取成功，再根据实际状态启用/核验自己的 Timer，测试自动领取。记录：

- 网站上传 POST 状态、真正完成接口、对象 HEAD；不以进度条 100% 作为证据。
- jobId、dispatchId、executionId、SCF RequestId、状态迁移和耗时；不要记录预签名 URL 或密钥。
- 真实 Layer 解码与编码、MP4/HLS/封面存在、大小与媒体格式、分片顺序、回调和数据库状态。
- 现有审核/发布流程正确，转码完成不应越过审核自动公开。
- 退出管理登录/无痕观看，生成真实二维码，再由物理手机扫码验证。
- 密码正确/错误、撤回、过期、主/子账号、越权对象、Range、HLS、拖动与首帧。
- iOS/Android、弱网、带音轨/无音轨/常见手机格式；关注旧 Layer 和约 517 MiB 临时盘约束。
- 成功后验证重复回调、超时、失败重试与恢复，不能靠重复扣额度完成。

### 优先 3：修复 favicon 502 与生产表现

先定位 `/favicon.ico` 命中的 Nginx location、上游和文件，区分网关 502 与 SVG 本身问题。抽查根路径、后台、观看页、客户自定义图标的 MIME、浏览器缓存和设备显示；不要只替换一张 SVG 就宣布 502 已修复。

同时继续实际页面语言、品牌、返回路径、邮件/重置链接、图标缓存、gzip、首帧和手机布局复查。保留用户语言偏好和客户自定义内容。

### 优先 4：试用、升级与付费验收

验证首码计时、各限额、预留竞争、取消/替换/删除、到期保留、升级恢复以及重复支付/故障恢复。当前 private 支付关闭，不擅自开启真实 Stripe 或改价格；先明确可用的授权测试路径。核对履约表引擎及同实例前提，不自动执行候选 SQL、不自动补发历史订单。

### 优先 5：剩余失败测试与法律文本

- 以最新 JSON 逐组修复 16 个失败组；真实敏感词能力与旧套餐约束应先判断业务需求，禁止删安全测试或复活废弃系统凑绿色。
- 旧官网 410 夹具按迁移后的业务入口改写，保留有效导出/统计覆盖。
- 补齐运营者完整地址、服务商/跨境/保存期限/商业规则并完成正式审核，页面仍是草稿。
- 第 12 项保持暂缓，直到用户澄清。

## 10. SSH、sudo 与 computer-use 的接手约束

### 10.1 SSH 复用

最近读取服务器失败原因为临时 socket 已失效，报 `Permission denied (publickey,gssapi-keyex,gssapi-with-mic)`；不是已经证明服务器不存在或账号无业务权限。

需要用户在**自己的 WSL 终端**解锁时使用既有命令，密码不发聊天：

```bash
ssh -M -S ~/.ssh/qrvidea-codex.sock -o ControlPersist=2h -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -N -f videa
```

连接恢复后，可先执行这种只读查询：

```bash
ssh -S ~/.ssh/qrvidea-codex.sock -o BatchMode=yes -o ConnectTimeout=10 videa 'tail -n 40 /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1/activate-pull.log'
```

- `user10349@localhost` 是本机 WSL，不是 `videaadmin` 服务器。不要让用户在本机直接 tail 服务器绝对路径。
- Docker 需要服务器 sudo，认证限定用户终端，Agent 无法复用密码；必要时让用户只执行已经准备、审阅和测试的具体命令。
- 不把需要用户输入密码误写成尚未授权部署，也不重复要求已授予的业务许可。

### 10.2 computer-use

- 用户已明确授权操作云控制台。接手应读取当前安装的 computer-use 技能与 guidance，不照抄旧工具调用。
- 此前使用 Windows `@oai/sky` 经持久 node_repl 操作 Chrome；窗口 ID 与元素索引会变化，必须重新观察。
- 规范禁止自动操作终端应用、认证对话框、密码管理与安全设置。用户自行登录、解锁、填写密钥时停止输入并等待。
- 文件选择框曾发生 cached app state；确认真实文件名焦点后键盘填 ZIP 路径成功。不能凭旧索引盲点、盲打。
- CloudStudio 可能保留旧工作区；ZIP 部署后需重新加载已部署代码，避免再次将旧代码覆盖线上。
- SCF 异步“提交成功”只代表收到请求，必须查看对应 RequestId 的 Response/Report 才能判断执行成功。

### 10.3 源码与秘密保护

- 本文生成前核对：分支 `fix/prelaunch-security-single-domain`，HEAD `3a486ee`，工作区约 **350 条**状态记录，包含大量前序未提交成果。计数不等于文件全部由本轮修改。
- **不执行 reset、clean、覆盖工作区、自动 commit/push、无关重构、批量依赖更新或机械品牌改名。** 用户没有要求清理这些差异。
- 遵循模块自己的规范：[API](C:/Users/10349/Documents/GitHub/QRVidea/services/api/AGENTS.md)、[Admin](C:/Users/10349/Documents/GitHub/QRVidea/apps/b-admin/AGENTS.md)、[Watch](C:/Users/10349/Documents/GitHub/QRVidea/apps/b-watch/AGENTS.md)。源码实际为 QRVidea，不应把父目录 Dify 示例说明当成本项目技术栈证据。
- 不输出 `docker inspect` 全量 Env、private 文件、根存储密钥、回调密钥、许可证、会话或云控制台访问 token。只输出所需脱敏状态。
- 生产发布先备份和核验当前版本，不盲目回滚数据库。上传校验清单使用 **LF**；曾因 CRLF 导致 `sha256sum` 失败，已修正。
- 旧成功函数与其他用户容器保持原业务，不把它们当可随意复用的测试资源。

## 11. 文档索引与历史结论的优先级

| 文档 | 用途 / 需注意的历史状态 |
|---|---|
| [本交接文档](C:/Users/10349/Documents/GitHub/QRVidea/docs/AGENT_HANDOFF_20261113.md) | 当前交接摘要，明确用户已确认切换但日志未复核；按后续真实证据继续更新判断 |
| [原整改过程记录](C:/Users/10349/Documents/GitHub/QRVidea/docs/PRELAUNCH_REMEDIATION_20261110.md) | 每轮详细修复、影响分析、测试日志；早期“未部署”“云函数暂缓”和中间失败数已被后续记录替代 |
| [阶段生产发布](C:/Users/10349/Documents/GitHub/QRVidea/docs/PARTIAL_DEPLOYMENT_20261112.md) | r2 真实发布、备份、回滚经过；其中“云函数暂缓/转码消费者未运行”是当时状态 |
| [SCF 主说明](C:/Users/10349/Documents/GitHub/QRVidea/docs/SCF_TRANSCODING.md) | 优先读新的 pull/presigned 部分；旧 Invoke/S3 章节是兼容方案，不是当前全部必配项 |
| [SCF 验证记录](C:/Users/10349/Documents/GitHub/QRVidea/docs/SCF_TRANSCODING_VALIDATION.md) | 本地/隔离/生产证据及 RequestId；仍有“等待用户切换”的旧措辞，以本文用户反馈及实际日志复核为准 |
| [Pull 部署操作](C:/Users/10349/Documents/GitHub/QRVidea/deploy/scf/PULL_DEPLOYMENT_20261112.md) | 产物、接口、变量、切换/回滚；“第三步尚未执行”现已收到用户执行确认，勿盲跑 |
| [品牌语言约定](C:/Users/10349/Documents/GitHub/QRVidea/docs/BRAND_AND_LANGUAGE.md) | 默认品牌、客户自定义内容、语言偏好边界 |
| [单域名部署](C:/Users/10349/Documents/GitHub/QRVidea/docs/DEPLOYMENT_SINGLE_DOMAIN.md) | 上传网关、回环端口、公开访问隔离及历史核对 |
| [旧 SCF 交接](C:/Users/10349/Documents/GitHub/QRVidea/docs/SCF_AGENT_HANDOFF_20261112.md) | 早期包与 CAM/存储准备阻碍；不能作为当前唯一状态依据 |
| [函数包对比](C:/Users/10349/Documents/GitHub/QRVidea/docs/SCF_PACKAGES_COMPARISON_20261112.md) | 旧成功函数与新包差异，部分待办已被后续部署完成 |

发布/操作脚本：[stage-pull.py](C:/Users/10349/Documents/GitHub/QRVidea/deploy/scf/stage-pull.py)、[activate-pull.py](C:/Users/10349/Documents/GitHub/QRVidea/deploy/scf/activate-pull.py)、[package-api.py](C:/Users/10349/Documents/GitHub/QRVidea/deploy/scf/package-api.py)、[r2 发布辅助](C:/Users/10349/Documents/GitHub/QRVidea/deploy/prelaunch-20261112/deploy.py)。

当前结论的优先级：**当前实际源码/运行与可复现证据 → 最新部署/验证收据 → 本文汇总及用户反馈 → 历史过程文档**。用户反馈也需保留来源标记。历史独立源码快照不保证复现当前脏工作区，不要因旧交接提到“未部署”否认后来真实发布。

## 12. 可直接发给接手 Agent 的任务说明

```text
请接手 C:/Users/10349/Documents/GitHub/QRVidea，先读
C:/Users/10349/Documents/GitHub/QRVidea/docs/AGENT_HANDOFF_20261113.md
和相关模块 AGENTS.md。保留所有未提交工作，不 reset/clean/commit/push。

项目品牌 QRVidea，面向墨西哥，默认西语但保留用户语言偏好。
原计划14项：4基本修复、9部分完成、1用户暂缓；不要把本地通过说成生产验收。
阶段修复r2及SCF拉取兼容API已发布，新函数已部署且实际preflight ready。
用户已回复“已切换/部署完成”，请先读实际激活日志和Timer状态，不要重复发布。

优先跑通既有 videa-hls-transcode-v2 的 pull + presigned 真实视频闭环：
上传→任务领取→现有Layer编码→私有RustFS→认证回调→审核发布→游客手机扫码。
不改旧参考函数 qrveo-mx-encoder-20261108，不要求用户提供管理员/CAM密钥，
不把SCF错误自动回落为Docker重型编码。密钥/密码不进聊天、日志或代码。

同时明确记录favicon.ico的502、剩余16个后端失败组（4失败断言+14加载失败）、
全站语言品牌/移动端、试用付费恢复和正式法律审核的待办。
后端GitNexus不可用时，用户已授权调用链审计+影响清单+专项测试替代。
先核实当前状态，再继续已授权修复；每项分别报告代码、测试、发布与验收证据。
```

---

本交接包含已实施工作与已知边界，不包含真实凭证。未完成的真实云端视频、手机、付款、法律及全站验收应继续保留待办，不能在交接时勾成完成。
