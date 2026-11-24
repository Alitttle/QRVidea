# 2026-11-24 线上接入 Google Tag Manager（GTM-NTL9H4KJ）

本次只改 a-site（`https://videa.qrveo.com` 官网/账号/观看页）的静态页面与 `server.py` 的 CSP，
不涉及 API、后台、Watch、数据库和存储。站点文件是打进镜像的（`apps/a-site/Dockerfile` → `/site/app`），
所以本目录提供的是**受控热修**：把 10 个文件复制进正在运行的 a-site 容器并重启，保留数据卷，失败可回滚。

> 热修之后，下一次镜像发布（`deploy/prelaunch-*`）会以镜像内容为准，把这些文件覆盖回镜像里的版本。
> 因此正式发布时仍应重建 a-site 镜像，本目录脚本只用于让 GTM 立刻上线。

## 1. 在本机 WSL 打包并上传

改动文件在仓库里已经提交，直接从工作区取：

```sh
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea
tar czf /tmp/qrvidea-gtm-20261124.tgz \
  deploy/prelaunch-20261124-gtm \
  apps/a-site/app/server.py \
  apps/a-site/app/index.html \
  apps/a-site/app/welcome.html \
  apps/a-site/app/auth.html \
  apps/a-site/app/recover.html \
  apps/a-site/app/solutions.html \
  apps/a-site/app/viewer.html \
  apps/a-site/app/privacy.html \
  apps/a-site/app/terms.html \
  apps/a-site/app/faq/index.html
sha256sum /tmp/qrvidea-gtm-20261124.tgz
scp /tmp/qrvidea-gtm-20261124.tgz videa:/home/videaadmin/apps/qrvidea/incoming/
```

## 2. 在服务器上解包

```sh
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming && \
  sha256sum qrvidea-gtm-20261124.tgz && \
  tar xzf qrvidea-gtm-20261124.tgz && ls deploy/prelaunch-20261124-gtm'
```

`sha256sum` 要与本机一致。

## 3. 先看一眼要动哪个容器

```sh
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming && \
  sudo python3 deploy/prelaunch-20261124-gtm/apply.py status'
```

脚本按名字/镜像里是否含 `a-site`/`website` 自动识别容器，识别出多个会列出来，用 `--container <名字>` 指定。
`status` 只读：打印当前容器内 `/`、`/login`、`/faq` 的状态码、CSP 和是否已含 GTM。

## 4. 执行热修

```sh
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming && \
  sudo python3 -u deploy/prelaunch-20261124-gtm/apply.py apply \
    --source apps/a-site/app 2>&1 | tee gtm-apply.log'
```

脚本顺序：校验源文件 → 备份容器内 10 个文件到
`/home/videaadmin/apps/qrvidea/releases/gtm-20261124/backup` → `docker cp` 覆盖 →
`chown 10001:10001` / `chmod 0644` → 重启容器 → 轮询容器内 `127.0.0.1:8765` 直到
`/` 返回 200 且 HTML 含 `GTM-NTL9H4KJ` → 打印三个页面的检查结果。

成功末尾是 `GTM_APPLIED`，状态写入同目录 `state.json`（600）。

**注意**：重启容器会有几秒不可用。若容器内监听端口不是 8765（镜像默认 `QRVEO_PORT=8765`），
健康检查会超时并返回 `GTM_APPLY_VERIFY_FAILED`，此时用第 6 节的命令人工核对，并按需回滚。

## 5. 公网验收

```sh
curl -sD - -o /dev/null https://videa.qrveo.com/ | grep -i content-security-policy
curl -s https://videa.qrveo.com/ | grep -c 'GTM-NTL9H4KJ'
```

- `Content-Security-Policy` 的 `script-src` 里要有 `https://www.googletagmanager.com`。
- GTM 计数应为 1。
- 浏览器打开首页：Network 里 `gtm.js?id=GTM-NTL9H4KJ` 返回 200；Console 里
  `Object.keys(window.google_tag_manager)` 含 `GTM-NTL9H4KJ`；GTM 后台「预览」能连上。

如果线上 CSP 仍是旧的 `script-src 'self'`，说明 Nginx 侧还有一条自己 `add_header` 的 CSP
（浏览器按两条的交集执行），需要在网关配置里同步放行 Google 域名后再验收。

## 6. 回滚

```sh
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming && \
  sudo python3 -u deploy/prelaunch-20261124-gtm/apply.py rollback 2>&1 | tee gtm-rollback.log'
```

只恢复这 10 个文件并重启容器，不动数据库、对象存储和其他服务。

## 7. 本地已验证

- `server.py` 新增 `SITE_HTML_POLICY`：`script-src` 放开 `'unsafe-inline'` + Google 域名，
  `connect-src`/`img-src`/`frame-src` 放行 GA/Ads/GTM；JSON/API 与用户发布页 `/q/<slug>` 仍用原来的严格策略。
- 本地起服务后 `/`、`/login`、`/faq`、`/privacy`、`/trial` 均为 200、含安装代码、响应头为新 CSP。
- 浏览器实测：`google_tag_manager` 已加载、`dataLayer` 有记录、控制台无 CSP 报错。
