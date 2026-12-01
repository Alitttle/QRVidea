# QR Videa：仅使用 videa.qrveo.com 的部署评估

## 官网旧入口回归检查（2026-12-01）

上线免费版本时，应从同一提交构建和更新 A 站镜像（`apps/a-site`）与 `/app/` 工作台。A 站镜像包含官网 HTML、前站脚本和处理旧链接的 Python 路由。工作台构建使用 `VITE_ADMIN_BASE_PATH=/app/`。仅更新工作台会让线上旧官网继续嵌入已改造的后台页面。

单域名网关可在官网的 `server` 块中包含 `deploy/nginx/retired-commercial-routes.conf`，在官网服务之前拦截旧 `/trial`、`/plans` 和 `/pricing` 地址。如已有同路径规则，替换旧规则。配置通过 `nginx -t` 后再随站点发布生效。

部署验收时直接请求 `/trial?lang=zh-CN` 和 `/plans?lang=zh-CN`，确认收到 `302` 且 `Location` 指向同域首页并保留语言。检查首页、行业案例和 FAQ 的响应 HTML 是否还有 `trialNav` 或 `plansNav`，确认行业案例仍可打开，并从 `/app/` 验证工作台左上角 Logo 能加载。

> 2026-11-11续修：前文包含早期只读部署评估，服务状态和风险项属于当时快照，不是当前生产核验。代码已补有界上传、受控媒体与沙盒；本地结果和最新发布步骤以第9节及PRELAUNCH_REMEDIATION_20261110.md为准。本轮没有生产部署。


评估日期：2026-11-06，Asia/Shanghai。结论：**现有域名可用于单域名部署，需要完成路径适配与验收；目前尚未完成公网访问。**

## 1. 这次选择的范围

用户无法联系域名提供方，选择继续评估仅使用已有的 `videa.qrveo.com`。后续方案不依赖新增 `app/api/watch/player/media/storage.videa.qrveo.com` 解析，也不要求用户先找到 Cloudflare 账号。

这份报告检查的是 `C:\Users\10349\Documents\GitHub\QRVidea`，当前 HEAD 为 `d2cfaa5bfe7a9e4e8c0cdb658923ad453626d2f5`。本地保留了此前部署构建所需的未提交改动；未核实 GitHub 远端 HEAD。本次没有修改业务代码、重建发布包、提交或推送代码，也没有连接或更改服务器。

本次新增本机验证脚本、验证记录和评估文档。用于验证的临时容器均不联网、不开放主机端口、不挂载业务数据；结束后按本次标签确认已全部清理。此前发布包和服务数据保持原状。

## 2. 用通俗的话解释

域名像一栋楼的地址。原方案给官网、后台、观看页分别设置门牌；单域名方案把它们放在同一地址下，改用不同的房间号，例如 `/app/` 和 `/watch/`。服务器入口根据房间号把请求交给对应程序，这个入口称为“网关”。

这改变的是网址分流方式。Python 官网、Vue 后台、Nest API、Nuxt Watch、播放器、MySQL、Redis 和 RustFS 继续各自运行，数据库不需要因此搬家或合并，也没有迁移到云函数的要求。

DNS 负责把 `videa.qrveo.com` 找到服务器；网关负责把访问交给正确程序；HTTPS 证书负责浏览器到服务器之间的加密。DNS 已指向服务器，不等于这三件事都完成。

## 3. 现场证据与边界

| 项目 | 证据时间与结果 | 可以得出的结论 |
| --- | --- | --- |
| 现有域名 | 2026-11-06 01:15 左右，本机解析 `videa.qrveo.com`，IPv4 为 `43.153.37.18` | 当前无需为主域名再添加 A 记录 |
| 公网网站入口 | 同次获准的网络检查中，TCP 80、443 均返回 Windows 10061，连接被拒绝 | 当前探测来源无法连接网站端口；不能据此单独确定是监听、云侧策略还是其他网络层原因 |
| 核心服务 | **上一次服务器验证是 2026-11-05**：API、存储、官网、后台、Watch、播放器、HLS 七个应用容器运行，仅绑定回环地址；MySQL/Redis 基础容器健康 | 已有服务器运行基础；这不是 11 月 6 日的重新巡检结果 |
| 已有权限抽查 | 2026-11-05 的 12 项定向检查通过，范围为一个合成试用账号、若干受保护接口和私有桶匿名访问 | 只能证明这些检查项，不代表所有租户、平台管理接口或上传权限均已验收 |
| 数据备份 | 上次基线备份为 84,855 字节，gzip 完整性通过 | 尚未完成恢复演练及异地备份 |
| 转码/后台任务 | 上次检查均未启动；可用内存约 222 MiB，无 swap | 不能将现有部署描述为完整媒体平台已经就绪 |
| HTTPS/手机扫码 | 尚未完成 | 不能对外宣布正式上线 |

机器检查记录见同目录 `CURRENT-STATUS.json`，其中 `not-started-awaiting-dns` 和通配 DNS 要求属于**旧的多子域名方案**。它是历史现场快照，不能作为本次单域名方案仍必须新增 DNS 的依据。

## 4. 推荐的单域名路径规划

下表是**待实施方案**，不是当前已经对公网生效的地址。

| 对外路径（都使用 videa.qrveo.com） | 对应服务 | 分流约定 |
| --- | --- | --- |
| `/` 及官网自身页面、资源 | Python 官网 | 官网作为兜底；保留自己的 `/api/*` 路由归属，逐项确定哪些旧接口允许公开 |
| `/app/`，普通用户入口形如 `/app/#/secure/overview` | Vue 后台 | 网关去掉 `/app` 后转发；后台构建资源、公共脚本、跳转全部使用这个前缀 |
| `/app/#/platform-admin/login` | 同一 Vue 后台中的平台管理页面 | 仍使用平台管理员令牌、角色与 API 守卫，不能靠网址保密隔离权限 |
| `/backend-api/*` | Nest API | 网关去掉 `/backend-api`，保留查询参数、请求体、认证头及正确的外部主机信息 |
| `/watch/*` | Nuxt Watch | **把 `/watch` 前缀保留给 Nuxt**，配合它的运行时 baseURL；不能再重复剥离前缀 |
| `/player/*` | 播放器静态服务 | 去掉 `/player` 后转发；检查主脚本及 extras/shop 等延迟加载资源 |
| `/hls/*` | nginx-vod | 去掉 `/hls` 后转发；需要配套处理清单内部的播放列表、切片和缩略图地址 |
| `/vod-upload`、`/vod-mp4`、`/vod-material` 及各自下级路径 | RustFS/S3 | **原样保留 Host、对象路径、编码和签名查询参数**；这些路径属于存储，不与 `/hls/` 混用 |

网关应显式处理 `/app`、`/watch` 等无尾斜杠入口；跳转保留查询参数。精确路由应优先于官网兜底，未知对象/接口应正常返回错误，不能一律返回官网 HTML。

采用 `/backend-api/` 的原因是官网已有自己的 `/api/login`、`/api/pages`、`/api/uploads` 等接口。把整个 `/api/*` 转给 Nest 会改变官网现有接口含义。拆出新的接口前缀可以清楚区分两个服务，后续再按真实使用情况收敛旧接口。

## 5. 已确认需要处理的代码与配置

### 5.1 官网入口：已有配置基础，仍需实际流程验证

`apps/a-site/app/server.py:560–561` 下发后台和 API 地址，`574–582` 拼接后台跳转。`apps/a-site/app/backend.js:13–18` 保留 URL 的路径部分，`73–80` 和 `161` 按配置拼接后台入口和接口地址。

因此可把后台配置为 `https://videa.qrveo.com/app`，API 配置为 `https://videa.qrveo.com/backend-api`。这是源码证据；尚未完成浏览器中的官网登录、恢复密码、试用与返回工作台验收。官网旧平台工具和旧业务 API 的公开范围需要单独收敛，不能因为它们在旧代码里存在就默认公开。

### 5.2 后台：Hash 路由适合挂载，但资源和跳转不能只改环境变量

已确认 `apps/b-admin/src/router/index.ts:592–594` 使用 hash 路由。普通用户和平台管理员可以继续使用同一后台构建产物中的不同 hash 页面。

但 `apps/b-admin/polyv.config.mjs:8–15` 在 private 模式下把构建资源根路径固定为 `/`；当前镜像 HTML 引用 `/assets/js/...`、`/qrveo-entry-bootstrap.js`、`/trial-integration.js` 等根路径。因此，直接把后台放在 `/app/` 而不处理资源，资源请求会落到错误服务或造成路径混用。

另一个明确问题是 `apps/b-admin/public/trial-integration.js:618–630` 返回当前工作台时拼接 `https://当前主机/#/secure/overview`，会漏掉 `/app/`，导致回到官网地址。需要统一后台基础路径，覆盖构建产物、index.html 公共资源和工作台跳转；不建议依靠 Referer 判断资源归属。

`apps/b-admin/src/utils/vod-private-runtime.ts:63–69` 的 API 地址读取保留路径，普通 API 与部分 fetch 调用已有前缀配置基础。不过依赖库如何组合 baseUrl、特殊请求、流式请求和 OAuth 回调仍需集成验证。

### 5.3 Watch：本机验证了路径挂载与静态资源，尚未验证完整观看

使用现有镜像 `vod-private/kingsway-front:git-d2cfaa5-r1`，进行了两个不联网的隔离容器验证。完整记录在 `logs/single-domain-watch-probe.json`，脚本在 `checks/single-domain-probe.py`。

| 运行配置 | 文档请求 | 文档引用的 8 个唯一资源请求 |
| --- | --- | --- |
| 仅 `NUXT_APP_BASE_URL=/watch/` | `/watch/forbidden` 和 `/watch/actuator/health` 返回 200 | 8 个全部 404，因为 HTML 仍引用根路径 `/_nuxt/` |
| 再设置 `NUXT_APP_CDN_URL=/watch/` | 相同请求返回 200 | 8 个全部 200，资源地址变为 `/watch/_nuxt/...` |

这证明当前镜像支持此处验证的路径和资源配置，符合 [Nuxt 的基础路径和运行时配置说明](https://github.com/nuxt/nuxt/blob/main/docs/4.api/6.nuxt-config.md)。**它没有证明客户端 hydration、有效视频播放、聚合页、租户权限或手机扫码已经通过。**

仍有这些明确的适配点：

- `apps/b-watch/server/utils/platformWatchConfig.ts:5–41` 和 API 的 `services/api/src/custom-domain/utils/domain-name.util.ts:3–27` 使用固定的平台域名集合，均没有 `videa.qrveo.com`。仅设置 WATCH_DOMAIN 不会自动更新这两个判断。应从可信部署配置识别精确平台域名，同时保留自定义域名与内容归属校验；不能把所有域名判为平台域名，也不能伪造 Host 绕过校验。
- `apps/b-watch/server/middleware/custom-domain-column.ts:7–22` 在服务器端按 `/column/` 匹配权限检查；迁移到 `/watch/column/` 后需确认 Nitro 提供的 pathname 是否已去除 baseURL，保证权限检查不会遗漏。当前本机探针未覆盖这一点。
- `apps/b-watch/server/utils/customDomainGuard.ts:63–64` 的禁止访问跳转固定为 `/forbidden`；专辑页面 `server/routes/album/index.html.ts:148` 的视频链接固定为 `/front/video/view?...`。这些浏览器根路径需要基于 `/watch/` 生成。
- API 的视频观看链接服务、后台分享链接、Watch 的域名改写脚本和发布聚合页的内部链接必须一起适配。`apps/b-admin/src/utils/resolveWatchShareBaseUrl.ts:63–69` 的普通视频分享默认走构建期 player watch host，需要和新运行地址统一。
- 当前 Watch 的 catch-all 会返回页面 HTML。使用虚构视频 ID 的 `/watch/front/video/view?...` 返回 200，**不能证明它解析到了正确视频组件，更不能证明视频有效或可播放**。API 默认生成的 `/front/video/view` 与 Watch 实际观看路由的映射，需要用真实合成视频验证。
- 应一并检查 PDF、图片、音频、表单、二维码、聚合页链接、动态路由、错误页和静态 public 资源，不能只检查首页。

### 5.4 存储：S3 签名不适合任意剥离路径前缀

建议保留 path-style 的桶路径，公开端点配置为 `https://videa.qrveo.com`，由网关把 `/vod-upload/*` 等路径原样转发 RustFS。不要先让 SDK 对 `/storage/桶名/对象` 签名，然后在网关把 `/storage` 删除；[AWS SigV4 的 canonical URI 包含请求绝对路径](https://docs.aws.amazon.com/AmazonS3/latest/developerguide/sig-v4-header-based-auth.html)，这种不一致会使签名失败。

还需验证 Host 头、编码、Range、分片上传、签名查询参数和下载响应；不能通过关闭验签解决。网关不得顺带公开 RustFS 控制台或管理接口。原始媒体路径的公开只代表网络可达，私有桶仍需有效授权。

### 5.5 HLS：播放清单里的后续地址也必须正确

当前 `deploy/docker/docker-compose/nginx-vod.conf:54–67` 基于 `/vod-mp4/` 生成缩略图和 HLS。采用外部 `/hls/` 前缀时，仅让第一份 m3u8 返回 200 不够。

[nginx-vod 官方说明](https://github.com/kaltura/nginx-vod-module#vod_hls_absolute_master_urls)中，master playlist 和 media playlist 的绝对 URL 开关默认开启；其默认地址还受内部 HTTP 协议影响。应在独立部署配置中选择并验证相对播放列表/切片地址，或设置正确的外部 HTTPS base URL。需要同时校验缩略图、主清单、子清单、切片和 Range 请求；当前尚未在这个方案下完成真实媒体测试。

## 6. 上线风险与实施边界

| 优先级 | 问题 | 对部署的影响与要求 |
| --- | --- | --- |
| P0 | `services/api/src/storage/rustfs.provider.ts:87–98` 将服务使用的长期 accessKeyId/accessKeySecret 放入上传凭据响应 | 未修复前不向不受信任用户开放上传和真实客户数据。应改为受用户、对象和有效期约束的上传授权，并做跨租户负向测试 |
| P0 | 单域名下，官网、后台、观看页和用户上传内容属于同一浏览器来源 | 需要审查可上传/可发布的 HTML、SVG 与聚合页脚本；验证净化、最小权限的沙盒及原始文件下载策略。不能直接把任意用户内容作为同源可执行页面公开；响应 sandbox 的行为参考 [MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox)。这是架构风险评估，尚未做攻击复现 |
| P0 | 反向代理前缀变化后权限路径、转发头与令牌处理未验收 | 重新测试匿名、普通用户、其他租户、平台管理员；所有方法都要覆盖，既测拒绝，也测合法访问；路径区分不能替代 API 鉴权 |
| P1 | 后台和 Watch 的根路径资源、跳转、分享链接不一致 | 可能出现白屏、登录后返回官网、二维码指向错误地址或权限检查漏配 |
| P1 | 公网 80/443 当前拒绝连接，证书未签发 | 需要重新核实服务器监听、云网络策略与证书申请。当前 DNS 条件具备，不保证所有公网连通条件已满足 |
| P1 | 2 GB 服务器的内存余量不足以同时开启转码和后台任务 | 按受限实验推进；转码启用前重新检查资源与并发，不能承诺完整平台稳定承载 |
| P1 | 恢复、重启、持续运行与真实媒体流程未完成 | 公开商业服务之前补齐数据恢复、更新回退、持续运行、上传到扫码观看的验收 |

单域名不增加购买域名的费用，也不因路径分流新增一套数据库。配置变更会使被重建的应用短暂不可用；新版本必须使用独立版本标识和可回退配置，保留旧镜像、数据卷、许可证和备份。不能重跑初始化数据库或删除旧卷来处理路径问题。

域名管理方未来仍能改变或移除解析。当前可以继续使用已有解析，但域名续期、长期控制权与 DNS 变更仍需之后补齐；这不要求本次先新增解析。

## 7. 分阶段实施与验收顺序

### 第一阶段：本机完成单域名适配

1. 固定上述路径表，保存旧版配置，建立新的增量版本，不覆盖已上传的 r1 包。
2. 适配后台构建路径、公共资源、工作台跳转，以及 Watch 的平台域名识别、路径权限检查、分享/二维码地址和内部链接。
3. 配置官网/后台/Watch 的浏览器 API 为 `/backend-api`；容器之间继续使用内部服务地址，避免服务器内部请求绕回公网。更新特殊接口、下载地址、Cookie 范围与转发头策略。
4. 生成单域名网关草稿、环境变量清单、HLS 配置和回退步骤，先在本机完整链路检查。保留 IP 限制作为实验入口的附加限制，并重新确认实际测试出口 IP；它不能替代用户身份鉴权。
5. 修复长期存储凭据下发和同源用户内容问题，再让外部普通用户接触上传功能。

这些属于定点适配，不需要更换技术栈或合并所有服务。

仓库对后台/API 方法编辑要求先做 GitNexus impact。本次未发现可调用的 GitNexus 工具，且未编辑这些方法。正式实施前需满足该仓库要求，保存受影响调用点，再执行对应测试；静态检索不冒充影响图分析。

### 第二阶段：服务器受限试运行

1. 通过 SSH 重新核查当前容器、版本、数据备份、内存、80/443 占用和网络连通性；如连接会话已失效，再由用户在自己的终端输入口令。
2. 上传增量运行包，校验完整性。仅更新本项目的应用和入口，继续复用既有数据库与数据卷。
3. 启动单域名网关，申请并验证 **仅 `videa.qrveo.com`** 的证书。HTTP-01 或 TLS-ALPN 验证可以依靠已经指向服务器的域名与相应可达端口，不要求为本方案新增通配 DNS；具体前提见 [Caddy 自动 HTTPS 文档](https://caddyserver.com/docs/automatic-https)。本轮没有提交证书申请。
4. 验证证书链、有效期、自动续期所需持久存储、HTTP 到 HTTPS 跳转、受限入口和回退；验证失败时只回退本项目入口/应用，不回滚或重建数据库。

如果云侧确实阻断了所需端口而当前子用户无修改权限，SSH 中的 sudo 无法代替腾讯云账号权限；需要实际具备该资源管理权限的人处理。当前端口拒绝的原因尚未定位，不能提前判定一定是该情况。

### 第三阶段：按真实用户流程验收

顺序是：官网 → 注册/登录或试用 → 用户工作台 → 上传小型测试媒体 → 生成/处理媒体 → 发布页面与二维码 → 用另一台手机扫描 → Watch 观看/聚合页 → 退出与再次进入。

同时完成：

- 普通用户不能访问平台管理数据，其他租户不能访问非公开内容或取得他人上传权限；平台管理员的合法操作正常。
- 浏览器 Network/Console 无错误 API 前缀、丢失静态资源、跳转循环和混合内容；Cookie、令牌及错误响应正确。
- m3u8 中所有子清单/切片仍位于正确 HTTPS 地址，Range、封面、PDF、图片、音频和自定义页面功能正常。
- 手机窄屏和 es-MX 文案可用，品牌与业务边界正确。此次路径评估不等于这些产品要求已经验收。

### 第四阶段：正式使用前补齐运维

完成备份恢复演练、异地副本、更新回退、重启后运行、日志与资源告警；根据转码与并发实测决定资源配置。只有业务、安全、真实手机和持续运行验收通过后，才能把“受限试运行”升级为正式对外服务。

## 8. 本次评估给用户的明确结论

**可以保留现有域名继续推进部署。你目前不需要购买新域名，也不需要先登录 Cloudflare 添加子域名。**

这次已完成单域名路径规划、源码核对，以及 Watch 子路径和 8 个资源的本机验证。需要的后续工作集中在路径/链接适配、权限与上传安全、网关 HTTPS 和真实业务验收。服务器上的正式切换尚未实施，完整平台尚未完成公网部署。

## 9. 2026-11-11 上传403的增量配置（待生产核对与发布）

经用户授权，从线上免注册试用入口上传12秒合成视频。API预上传和凭证接口成功，但`POST https://videa.qrveo.com/vod-upload`返回Nginx HTML 403，未到上传完成/发布/生成二维码阶段。因此目前不能把“扫码要求登录”归因于具体线上观看路由。后续通过用户解锁的 WSL/SSH 临时连接只读核对配置，已确认直接拒绝规则，见本节末的线上证据；尚未修改服务器。

本仓库通用片段`deploy/nginx/storage-locations.conf`使用本地 Compose 的127.0.0.1:30900；**当前线上专用候选为 `deploy/nginx/storage-locations.videa.conf`，使用已核实的127.0.0.1:43900**。两者覆盖三个桶根路径及对象路径，将请求原URI、查询串、Host（含端口）、签名头和请求体原样透传。没有把桶改为公开、放宽签名或设置`auth_basic off`。上线前核对实际桶名、端口、已有精确/前缀/正则location及server级访问控制；替换既有桶拒绝规则，不追加第二条冲突正则。分别合并到本项目HTTPS及18080回环server；不能直接替换整份服务器配置。

Windows隔离Nginx 1.30.6已通过配置语法及实发请求测试：三个桶的有/无末尾斜杠POST、multipart原始正文、签名查询/头、编码路径、Range 206/Content-Range、上游403保持、相似非桶路径404。上游是测试替身，尚未证明真实RustFS POST policy可用。

生产操作须先取得用户确认（开发规范第12项）。本轮代码增加受控媒体，不能只发布上传网关后开放业务；需要协调以下变更：

1. 保存当前网关、镜像、环境变量与桶策略备份。该线上实例的S3回环端口已核实为43900；保持既有映射，不套用通用本地30900，也不公开存储端口。发布前复查监听与健康；秘密仅留在受限目录，不回传或提交。
2. 为API、worker和nginx-vod准备一致的随机MEDIA_INTERNAL_TOKEN；API/worker使用一致的实际JWT_SECRET。Compose示例及Kubernetes common/app-secret.yaml.example提供字段示例，必须替换占位符。不要在不一致的服务版本间轮换密钥。
3. 在受限测试环境同步构建API、Admin、Watch和nginx-vod，应用受控媒体路由与内部HLS门禁，再将三个业务桶设为私有；核对素材预览、项目保存后重开、公开图片/PDF、页面HTML/CSS和HLS切片都使用正确能力。RustFS和nginx-vod原始端口不直接对外开放。
4. 合并已审阅网关片段，核对实际location、桶名、Host、查询串和路径；执行实际配置nginx -t成功后，只reload本项目网关，保留已有入口门禁。
5. 用合法有界凭证上传样片，确认存储响应、完成回调、转码、发布和业务二维码；手机匿名观看、密码、撤回、到期、付费恢复、Range与拖动均须通过。旧公开URL和缓存应停止可用；HTML沙盒不得读取管理端存储，CORS不得扩大到管理接口。完成RustFS真实签名与桶策略负向检查。
6. 失败时先关闭新增业务入口，再协调恢复已备份的应用、nginx-vod和网关。不要为了恢复图片直接重新公开桶；如旧版只能匿名访问，需先明确回滚中的访问策略。不要重建数据库、删除卷或清空试用状态行。

本地实际Nginx替身测试同时覆盖内部令牌缺失/错误返回403、合法转发及Range。Compose/Helm初始化和辅助脚本现均将三个业务桶设置为private；这些是待发布配置，没有改变线上现有桶策略。本轮尚未执行上述生产步骤。

### 线上只读核对结果（2026-11-11）

用户提供 WSL Ubuntu / user10349 / ssh videa，并在自己的终端解锁临时 SSH 复用连接。已读取 `/etc/nginx/conf.d/videa-https.conf` 和 `videa-loopback.conf`：HTTPS 与 127.0.0.1:18080 两个 server 均包含以下规则：

```nginx
client_max_body_size 10m;
location ~ ^/(vod-upload|vod-mp4|vod-material)(/|$) {
    return 403;
}
```

外部 HTTPS 与回环入口对 /vod-upload 的 HEAD 均复现 Nginx 1.14.1 HTML 403，与先前小样片 POST 响应一致。规则直接拒绝桶根上传，是已确认的阻断点；10 MB 默认上限也不支持已确认的 100 MB 试用文件。修复片段在存储 location 内覆盖为 500m（预留 multipart 开销和原非试用类型上限），实际试用文件仍由 POST policy 和 API 的 100 MiB 校验限制，不把网关上限当作产品额度。

首次按通用端口搜索未见30900或9000；用户重新解锁连接后，读取发布目录的compose.live/next/single-domain/single-domain.v2.json，仅提取服务名、镜像占位引用和端口。四份均声明RustFS `127.0.0.1:43900:9000`。随后独立核实ss实际监听127.0.0.1:43900，`GET http://127.0.0.1:43900/health`返回200；匿名读取桶根返回S3 XML 403。**已排除“没有存储上游”的猜测，当前上游是43900；通用30900仍不能直接套用。**桶根403只能证明该匿名请求被拒绝，不等于三个桶的全部对象策略已审计。

运行中的API直连43115及公网/backend-api下，对`/media/stream/invalid/vod-material/nonexistent.pdf`均返回404，而本地新接口会拒绝非法票据。所读single-domain.v2清单未声明MEDIA_INTERNAL_TOKEN，旧nginx-vod配置也无内部令牌检查。清单不是实际容器环境的完整快照，不能据此断言运行时的JWT或秘密缺失；实际新增媒体路由尚未上线，需要与有界上传、私有桶和后台/观看端协调切换，不能仅解除网关403。

当前SSH账户不能读取/var/log/nginx，也无Docker socket权限，非交互sudo未获授权；没有取得活动容器详情、桶策略或错误日志。用户已重新建立1小时临时复用连接，必要的提权仍须用户在自己的终端完成。没有读取私钥、密码或实际环境秘密。不能据此声称真实上传或扫码已恢复。

本地真实Nginx测试分别执行通用与线上43900候选，**2/2通过**：包括server默认10m时存储location透传11 MiB正文；签名、路径、Range和内部令牌检查保留。日志为.prelaunch-gateway-live-port.log。测试上游仍为替身；线上RustFS只完成只读健康/匿名拒绝检查，未验证真实签名上传或手机扫码。

### 线上只读复核与压缩响应（2026-11-12）

用户重新解锁SSH复用连接后，复查HTTPS与18080配置：三个业务桶的直接403规则仍在；RustFS仍监听127.0.0.1:43900且GET /health返回200；公网/backend-api/media/public仍404，不能视为新媒体路由已经发布。没有修改配置或桶策略。

读取/etc/nginx/conf.d/00-gzip.conf确认已启用gzip。经服务器本机127.0.0.1:18080网关、指定Host: videa.qrveo.com及Accept-Encoding: gzip的实际GET请求，官网/与后台/app/均返回200、Content-Encoding: gzip及Vary: Accept-Encoding。这仅证明这两份HTML在回环网关的压缩响应；不代表公网CDN、所有脚本、首帧和手机性能验收通过，也不涉及用户已暂缓的“压缩改回静态资源”架构事项。

同一路径下GET /watch/qrvidea.svg返回302至/watch/videos/category/qrvidea.svg，未获得品牌图片200响应；没有跟随该跳转或将其当作新图标上线证明。需要发布对应静态资源后，再检查实际引用地址、缓存及设备显示。此前shell循环请求的HEAD结果未用于此结论，上述结果均来自独立的明确URL GET请求。
