# SCF 转码迁移验证记录（2026-11-12）

## 后续续查：computer-use 与子账号接入（优先于下方历史记录）

已根据用户明确授权恢复部署调查；旧参考函数不修改。实际 UI 已完成：修复 Entryfile 未找到的代码包部署，index.main_handler 状态恢复正常；创建 QRVidea 自己的每分钟定时器 qrvidea-transcoder-poll-1m，保持关闭。执行真实云端 preflight，请求 703c7820-29b7-47ab-9937-9c267ac63ce0，报 MISSING_QRVIDEA_CALLBACK_BASE_URL；函数当前无环境变量，Layer 与真实转码尚未验证。

本地新增显式 pull 模式、认证领取接口、跨副本 requestId 原子幂等与租约恢复；按新参考文档增加十分钟公网 GET/PUT 预签名，绑定任务/执行/输出路径及上传长度，函数推荐不持有 RustFS SecretKey。HLS 和关键帧改为四秒。未执行文档中的新建函数/Layer、CAM 配置或自动回落本机。

已执行：函数源码 16 项通过，独立单文件入口同样 16 项通过；API 协议/编码/签名授权/真实预签名及既有 HEAD 专项 5 组20项通过；真实隔离 Redis 10 项通过（包含三项新拉取测试）；最终预签名版本 API+worker 构建通过。最终全量复跑为254组通过、16组失败，2058项通过、4项失败、1项跳过，失败数量仍为既有基线。发布脚本12项测试通过，包含保持旧回调密钥、拒绝缺失密钥和拒绝覆盖密钥导出文件；不宣称全量通过。

2026-11-12 后续：用户执行 stage-pull.py 后，服务器日志实际确认 API_STAGED、PULL_API_STAGED、FUNCTION_CONFIG_READY，受限 function.env 已存在；兼容 API 已发布，仍为 legacy。新包目录 incoming/scf-pull-20261112-r1，每个文件摘要和12项脚本测试在生产 Python3.6通过。原 RustFS 专用身份准备在 aliases 阶段失败，presigned 模式不依赖该身份。

函数文件选择框此前出现 cached app state 索引失败，本轮通过确认文件名焦点后键盘填写路径恢复，已发布 SHA-256 为 2db636c2987a09c34b7ca8a0b76c8d785e61a0877798eb53b6b3985735a14d63 的八文件 ZIP。独立观察确认函数绿色正常，重新加载已部署工作区后看到 storageMode 配置与 hls_time 4，新版实际代码已加载。修改时间显示2026-11-12 20:20:25。定时器仍未启用；变量仍需配置，真实视频接入未完成。

用户随后完成8项变量导入并保存。实际云端预检请求 `0be047c4-9810-4335-9050-1fb6dd739c11` 成功，日志 Response 返回 status=ready、Node v18.15.0、FFmpeg N-47683-g0e8eb07980-static（2018）、FFprobe N-66595-gc2b38619c0-static（2023），tempFreeBytes=542113792，执行36ms、使用内存约13.094MB。此检查证明配置与既有Layer可执行，不证明公网传输或编解码格式全部支持。控制台编辑配置时附带 cfs:DescribeCfsServiceStatus 拒绝提示；本方案不使用 CFS，变量实际保存后本次预检成功。

API-only切换/回滚脚本 activate-pull.py 已上传，生产机5项专项测试及摘要通过；等待用户在自己的终端执行 sudo 切换。尚无 SCF_PULL_ENABLED 的实际部署日志，不把测试输出中的同名字样当成已切换证据。

以下为较早交接与 Invoke/S3 模式的历史记录，当前状态以上方后续续查为准。此前接手入口：`docs/SCF_AGENT_HANDOFF_20261112.md`。

当前结果：**SCF 兼容 API 已部署到生产，编码选择仍为 legacy；用户已报告手动部署函数代码，真实腾讯云联调尚未完成。** 已在服务器生成专用回调密钥，但尚未确认 CAM 调用凭证和云函数环境变量；没有调用 CreateFunction 或修改 MySQL schema。用户报告的代码部署不等于函数入口、Layer、网络和真实视频已验证。

## 实际发布续查

2026-11-12，服务器 `/home/videaadmin/apps/qrvidea/incoming/scf-20261112-r1/stage-api.log` 已输出 `API_STAGED`。仅替换 API 容器；脚本确认其他现存容器 ID 不变，未启动 worker 或 encoder-worker。RootFS 与运行配置验证复用上一版发布检查；回滚文件位于受限目录 `/home/videaadmin/apps/qrvidea/releases/scf-20261112-r1/compose.rollback.json`，生产回调密钥只写入 root 可读文件。

服务器内网 API 健康返回 **200**，外部官网与后台返回 **200**，新回调未签名 POST 返回 **401**，公网健康接口仍按限制返回 **400**。外部 7 项检查全部符合预期，匿名管理接口、裸 HLS 与私有素材仍返回 **403**；记录位于 `deploy/scf/public-verification.json`。这些是 API 部署证据，不代表 SCF 已执行或实际视频已播放。

本次重跑 API/worker 构建通过；3 组 API 单测共 **21 项通过**；单文件版本在官方 Node.js **18.15.0** 隔离容器中复用原函数行为测试 **10/10**；发布脚本 **7/7** 同时在本机和生产 Python 3.6 通过。离线组装后的 API **1434 个编译文件**已逐一核对 SHA256。未再次运行全量后端测试，下文全量结果为此前记录。

用户提供的旧函数包 `C:/Users/10349/广告素材/墨西哥出海/videa-hls-transcode-v2.zip` 已检查，包含根目录 `index.js`，SHA256 为 `bc44782dc1d89bac4d769ad7d174b563d6f798df0e248a4beb8d2453a25e0d87`。备份已作为 `previous-function.zip` 上传 incoming 目录。用户随后报告已手动部署正式代码，部署版本尚未独立核实。单文件版为 `services/scf-transcoder/artifacts/index.single.js`，已在独立临时目录载入并跑通原 10 项行为测试，不依赖旁边的 `lib/`。

此前云控制台自动操作中断，没有通过自动操作修改环境变量或账号权限。后续函数代码部署为用户手动完成。

原 Docker Worker、Redis、RustFS、数据库调用链已逐项定位，见主部署文档“原 Docker 模块核对”。新增 RustFS 专用身份准备脚本，在本机完整发布脚本测试 **16/16** 通过；其中存储脚本 **7/7** 已在生产 Python 3.6 通过，上传文件 SHA256 与本地一致。真实 RustFS 授权和公网探测结果仍以脚本执行日志为准，不能用模拟测试代替。

用户起初报告执行存储准备命令，但后续提供的提示符为本机 WSL `user10349@localhost`，本机读取远端路径失败；尚无服务器实际执行成功的证据。已提供包含 `ssh -t videa` 的完整远端执行命令，结果待核实，不能记为 RustFS 已配置成功。用户确认暂时联系不到腾讯云管理员，因此后端自动 Invoke 的 CAM 身份仍是明确阻碍；尚未切换 SCF，不把控制台手动部署代码视为网站已改用云端编码。

当前配置阻碍：腾讯云当前子账号无权查看 API 密钥。需要主账号/管理员为后端提供仅针对该现有函数的 `scf:InvokeFunction` 身份；策略模板位于 `deploy/scf/cam-invoke-policy.template.json`，其中主账号 UIN 必须核实替换。密钥在用户自己终端通过 `save-invoke-credentials.py` 隐藏录入，该脚本只保存 root 可读文件，不切换编码器。RustFS 专用身份、函数环境变量、现有 Layer 实测、编码选择切换和真实视频联调仍待完成。

## 改动影响审计

按用户已授权的替代检查执行人工调用链分析；本会话没有可用 GitNexus。保留工作区原有未提交修复，不进行 reset、clean、commit 或 push。

| 入口/符号 | 上游与影响范围 | 风险与验证 |
|---|---|---|
| `EncoderService.startEncodeFromQueue/addVideo` | 上传确认、视频重试→元数据检查→额度预留→原编码队列 | 高：显式 SCF 分支，试用只预留一次，旧路径保留；上传准备测试、既有调度测试 |
| `getMaxBitrateStream` | `addVideo` 的视频/音轨选择 | 支持缺省流码率、数值字符串；视频码率采用容器码率兜底，有针对测试 |
| `ScfTranscodeService`（新增） | API/worker 初始化→Redis 持久派发→腾讯云异步 Invoke→专用回调 | 高：真实 Redis 验证 CAS、重复事件、跨副本并发、重启、未知 Invoke 结果、超时及大积压优先处理 |
| `EncoderService.completeScfJob`（新增） | 已认证成功结果→对象核对→日志/ext/上传状态→等待审核 | 高：元数据单次 compare-and-set、重放标识、保留已审核/发布状态；缺文件/错大小拒绝成功 |
| `MediaAccessService/MediaTicket/MediaController` | 视频/封面分享→资源票据→HLS/Range 读取 | 高：仅 SCF 路径携带 `staticHls`，保持所属资源/密码/试用校验，静态分片走私有 S3，旧视频走既有 nginx-vod |
| `EncodeDispatcherService.isEnabled` | 独立 API worker 的 K8s 队列派发 | SCF 模式禁用旧派发，防止两路处理；既有派发测试通过 |
| `EncoderModule` | API 与 worker 依赖注入 | 注册新服务/回调，API 与 worker 构建通过；未改 MySQL schema |

## 已执行验证

| 项目 | 结果 | 范围限制 |
|---|---|---|
| Node.js **18.15.0** 一次性容器函数单测 | **10/10** | 覆盖配置拒绝、精确 Layer 路径、预检、S3 请求规范、回调协议、重复事件、失败及清理；不等于真实 Layer 已验证 |
| API 专项 | **4 组、28 项通过** | 协议、上传准备/结果应用、媒体权限及真实 Redis 状态机；包含下行真实 Redis 7 项 |
| 独立真实 Redis 7 容器 | **7 项通过** | 两副本原子领取、全局并发、超过一批的积压仍能完成落库、伪造/过期/跨执行回调、DB 故障重启恢复、Invoke 超时、函数强杀及三次失败 |
| Node.js 18.15＋真实 FFmpeg＋隔离 RustFS | **带音轨、无音轨两例通过** | 各 7 秒、两档、每例上传 10 个输出对象；HTTPS 代理保留签名 Host；使用本机测试 FFmpeg，不是腾讯云 Layer |
| 真实 HLS 文件检查 | **通过** | H.264、音轨有无、分辨率、ENDLIST、跨第 6 秒分片解码、JPEG 非空、回调 HMAC、临时目录清空；不是手机浏览器扫码验收 |
| API 和 worker `npm --node-options= run build` | **通过** | 构建本地源码，不代表生产已运行新镜像 |
| 全量后端（排除 integration） | **252 组通过、16 组失败；2052 项通过、4 项失败、1 项跳过** | 与修复前失败组名完全相同；原基线 250 组通过、2040 项通过，失败断言仍为 4 项 |
| ZIP | **通过** | 6 个白名单文件，根目录有 `index.js`，逐文件 SHA256 与源码一致，ZIP CRC/包 SHA256 正确；不含 env、二进制或 npm 依赖 |

专项命令（API 目录，隔离测试 Redis 位于 `127.0.0.1:16379`）：

```powershell
$env:SCF_TEST_REDIS_URL='redis://127.0.0.1:16379/0'
npm --node-options= test -- --runInBand --runTestsByPath src/encoder/encoder.service.scf.spec.ts src/encoder/scf.protocol.spec.ts test/integration/scf-state-redis.spec.ts src/media/media-access.spec.ts
npm --node-options= test -- --testPathIgnorePatterns=integration --runInBand
npm --node-options= run build
```

`--node-options=` 是当前 Windows 项目 npm 配置的既有兼容方式，避免 `${PWD}` 被错误解释为模块路径。集成测试只允许连接这个固定本机测试端口，不允许指向生产 Redis。

原有 4 项断言失败：实名敏感词检查 1 项；旧套餐源码约束检查 3 项。其余 14 个失败组是原有的模块加载/旧依赖等错误。本次不将它们隐藏、改为跳过或宣称完整测试通过。全量失败组与修复前 `qrvidea-prelaunch-export-import-results.json` 对比一致。

## 部署包与未验证项

部署包位于 `services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip`；完整 SHA256 与单文件清单见同目录 `manifest.json`。打包脚本可重复生成，入口 `index.main_handler`，没有运行时第三方依赖。

仍需在实际腾讯云完成：既有函数地域/异步执行核对，现有 Layer 的架构和编解码能力，临时盘容量，CAM 最小权限，RustFS 专用身份，函数代码/环境变量部署及公网 HTTPS 下载/上传/回调。生产 API 已按本页续查记录发布，但尚未启用 SCF。最后必须以网站真实上传→SCF→数据库完成→发布→手机游客扫码和拖动播放验收。不能仅上传 ZIP 就认定网站已改用云函数。

部署及回滚按 [SCF_TRANSCODING.md](SCF_TRANSCODING.md) 操作。特别保留 nginx-vod 为旧视频提供播放；含 SCF 新视频后，回滚编码选择可以保留新 API，整体退回旧 API 会失去静态 HLS 识别能力。
