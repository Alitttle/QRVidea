# Veo Assistant：官网获客系统（方案 A）

更新：2026-10-28。已替换此前的 tawk.to 方案，不需要第三方客服账户、Widget ID 或付费 AI。

## 业务范围与权限

- 入口仅在官网 / 和公开 FAQ /faq。匿名访客可先查看欢迎语、用基础关键词规则查询现有 FAQ，再自愿提交邮箱或 WhatsApp 及咨询；姓名可选。
- 基础规则帮助不伪装成 AI 或在线人工。未匹配时邀请后续联系，不承诺回复时限。运营人员通过访客提供的渠道人工跟进，本阶段没有实时聊天或 WhatsApp 发信服务。
- 问答复用 app/faq/data.ts。界面支持 es-MX、英语、简体中文，不自动翻译用户输入。
- 线索仅属于 QRVidea 平台，保存于独立 MySQL，表中没有 tenant_id、workspace_id 或 SaaS user_id。既有租户栏目联系表单、观众业务保持原状，它们不是此获客模块。
- 独立后台 /platform-ops 仅平台所有者和显式授权的 marketing_operator 可访问。普通 SaaS 所有者也无权限，Console 没有线索入口。不存在公开注册运营账号的接口。
- 第一个平台所有者通过本机命令创建；所有者登录后可授权、撤销运营人员。撤销立即使对方会话失效。运营人员不能授权他人。

## 本地启动

实际可运行项目是 **Python HTTP 服务 + React/TypeScript 组件**；SaaS 保持现有 SQLite。本次新增独立 marketing_leads 后端包和真正的 MySQL，没有重构整站为 Next.js/NestJS。

先启动 Docker Desktop。PowerShell 切换到项目 app 目录，执行：

```powershell
& 'C:\Users\10349\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' -m marketing_leads setup
```

命令可重复执行，启动专用容器并初始化表：

| 服务 | 本机地址 | 用途 |
| --- | --- | --- |
| MySQL | 127.0.0.1:13308 | qrveo_marketing 独立数据库及专用数据库用户 |
| Mailpit SMTP | 127.0.0.1:1026 | 接收本地通知，不向互联网投递 |
| Mailpit 查看 | http://127.0.0.1:8026 | 查看实际通知 |

Compose 位于 app/marketing-leads/compose.yaml，使用已有 mysql:8.0 和 axllent/mailpit:latest 镜像，启动默认不拉取镜像；新电脑需先准备镜像。专用命名卷持久保存数据库和邮件，不修改参考源码包或其他 Docker 服务。

首次 setup 自动生成随机数据库密码、限流密钥，存于仅服务端读取的 app/data/marketing-leads.json 和 app/data/marketing-compose.env。不要发到聊天、提交仓库或放入前端变量。HTTP 静态路由不开放这些文件。已有 MySQL 卷不能靠修改 env 文件改密，需走数据库正式改密流程。

## 创建你的平台所有者

仍在 app 目录执行：

```powershell
& 'C:\Users\10349\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' -m marketing_leads owner
```

按终端提示输入自己的邮箱和运营密码，两次密码不回显。不自动使用 SaaS 账号，不提供通用默认密码；已有所有者时拒绝重复初始化。平台密码为 8–128 字符，与 SaaS 策略独立。

启动项目：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

更新后端代码需先停止旧服务再启动。官网 http://127.0.0.1:8765/ ，运营后台 http://127.0.0.1:8765/platform-ops 。授权运营人员使用各自独立账号登录。

## 完整跟进流程

1. 访客打开 Veo Assistant，无需注册即可查询 FAQ，不强制先留联系方式。
2. 主动点击申请跟进，或规则未匹配时，显示自愿填写表单。
3. 邮箱、WhatsApp 至少一项；电话含国际区号，例如 +52。必须填写咨询并同意仅用于本咨询的联系用途，没有营销订阅授权。
4. 服务端校验后，同一 MySQL 事务保存线索和通知任务，再返回确认；submissionId 防止请求重试重复建单。聊天消息不会被逐条保存。
5. 后台线程经 Mailpit 发送通知，在 8026 查看；正文包含联系方式、咨询及同意版本。
6. 所有者及已授权运营人员可查看 Email、WhatsApp、咨询、来源页面和提交时间；可按联系方式（不区分邮箱大小写，电话可带空格）、开始/结束日期、待跟进/已联系/已解决组合筛选，点击“查询”。结束日期包含当天，按当前设备时区计算。每页 50 条；点击“清空筛选”恢复列表。
7. 在线索卡片选择状态后点击“保存状态”；可先标记已联系，通过访客提供的渠道人工沟通，处理完成后标记已解决。历史 closed 记录启动时原地转换为 resolved，不删除原始咨询。
8. “导出 CSV”导出已经点击查询生效的全部筛选结果，不只当前页；最多 10,000 条，超过时提示缩小范围，不截断数据。文件 UTF-8 BOM，提交时间为 UTC。Email、WhatsApp、咨询等内容作表格公式注入防护，部分值会带文本前缀单引号；原始数据库内容不变。导出受平台认证、同源及 CSRF 保护，并记录审计。运营人员有读取/跟进/导出权限，但只有所有者可授权别人。
9. 通知失败不丢咨询，30 秒起指数退避、最长 1 小时，后台可手动重试。SMTP 发送与数据库确认间若进程崩溃，可能重复通知，不能承诺严格仅投递一次。

## 手动验证一条测试线索

1. 启动本地服务及上述 MySQL / Mailpit，在官网或 FAQ 打开 Veo Assistant，点击申请跟进。
2. 使用你能识别的测试邮箱（例如 local-test@example.invalid），填写咨询并勾选仅用于咨询跟进的授权，提交后应显示“咨询已保存”。
3. 用平台所有者或授权运营账号打开 http://127.0.0.1:8765/platform-ops ，按测试邮箱查询，应看到真实咨询、来源及提交时间；刷新后仍存在，说明数据已持久化。
4. 修改为已联系，再修改为已解决，按对应状态查询确认；下载 CSV 检查该条记录。
5. 在 http://127.0.0.1:8026 查看 QRVidea marketing lead 通知，核对邮箱及咨询正文。通知走本地 Mailpit，不会发给真实外部收件人。
6. 登出运营后台后，或仅使用普通 SaaS 账号时，不能访问后台线索数据或导出。页面空壳可公开加载，但线索 API 始终需要平台账号。

## 安全与停用

- 公开 POST /api/marketing-leads 只能提交，GET 返回 405。后台 /platform-ops/api/ 使用独立运营身份和权限校验，不依赖隐藏菜单。
- 随机会话令牌哈希存储；Cookie 为 HttpOnly、SameSite=Strict、Path=/platform-ops。8 小时绝对过期、30 分钟闲置过期。写请求校验平台 CSRF 及同源。本地 HTTP 不设置 Secure；生产需 HTTPS 并开启 secureCookies。
- 提交每 IP 每 15 分钟固定窗口 12 次；登录另有 IP、账号限制。限流身份 HMAC 保存，不保存原始 IP。有蜜罐、长度限制、服务端白名单。窗口交界可能允许连续两批，这是固定窗口限流边界。
- 后台通过 textContent 显示访客文本，不执行 HTML。读取、导出、状态、授权操作有审计；访问日志不记录密码或咨询正文，也不记录运营查询参数中的联系方式。
- /support-config.json 仅公开启用状态、提供方和同意版本，不公开凭据、联系方式或数据库信息。
- MySQL/Mailpit 仅绑定本机。能访问本机 Mailpit 或配置文件的人可看到通知，不要对外暴露开发服务。
- 停用：将服务端 marketing-leads.json 的 enabled 改为 false，重启项目。FAQ 仍可使用，留资表单隐藏，无伪造成功或无效聊天按钮。

## 验证与边界

在 app 目录执行：

```powershell
& 'C:\Users\10349\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' test_marketing_leads.py
& 'C:\nvm4w\nodejs\node.exe' partners/node_modules/typescript/bin/tsc -p faq/tsconfig.json
& 'C:\nvm4w\nodejs\node.exe' faq/build.mjs
```

测试用随机独立 QA MySQL schema、临时 SaaS 数据库、测试运营账号，结束删除 QA schema，不往日常线索库写测试记录。--serve 留住 8766 测试服务供浏览器验收，完成后在项目根目录创建 outputs/marketing-qa/stop 文件，使测试进程正常清理退出。MySQL 驱动及本机认证依赖见 app/marketing-leads/requirements.txt，已安装于 app/vendor。

本阶段验证本地保存、通知和人工跟进；不发送真实外部邮件或 WhatsApp。真实手机软键盘仍需设备验收。上线前再补真实隐私政策、数据保留/删除流程、生产邮件发送及 HTTPS/部署配置；本次不伪造政策链接，不承诺这些生产内容已完成。

