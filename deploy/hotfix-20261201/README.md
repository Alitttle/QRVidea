# 2026-12-01 上线包：退役试用/套餐路由 + 侧边栏 logo

对应提交 `88b2208`（搭档），本次只动官网静态页与后台产物，**API 不变**。

## 这次改了什么

| 范围 | 文件 | 说明 |
| --- | --- | --- |
| 官网 | `welcome.html`、`auth.html`、`solutions.html`、`solutions.js`、`i18n.js`、`faq/index.html` | `/trial`、`/plans`、`/pricing` 退役：脚本里兜底跳回首页，并从导航里移除「试用/套餐」入口；`i18n.js` 缓存参数升到 `20261201-retired-routes` |
| 后台 | `app-sidebar-nav.vue` | 侧边栏 logo 由硬编码 `/images/qrvidea.svg` 改为 `import` 资源（打包后走 `/app/assets/img/…`），修掉 `/app/` 部署下的 404 |
| 网关（可选） | `retired-commercial-routes.conf` | `location ~ ^/(?:trial\|plans\|pricing)/?$` → 302 到首页 |

不装 nginx 也能用：`i18n.js` 会在这些路径上直接 `location.replace('/?lang=…')`，只是多一次 JS 执行。装了以后是服务端 302，更干净。

## 三条命令（WSL）

```bash
# 1. 上传（约 12 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261201 && \
tar czf - *.tar.gz *.conf apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261201 && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261201 && ls -l ~/apps/qrvidea/incoming/hotfix-20261201'

# 2. 预检（只读）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 apply.py status'

# 3. 执行（备份 → 替换 → 重启 → 验收，失败自动回滚）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

成功标志：

```
BACKED_UP site  27.8 MiB
BACKED_UP admin 39.4 MiB
CHECK site_home OK status=200        # 首页引用了 i18n.js?v=20261201-retired-routes
CHECK admin_app OK status=200
CHECK admin_logo OK status=200
DEPLOYED_OK
```

## 可选：装上服务端 302

分两步，先看它打算改哪个文件、插入到第几行：

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 apply.py routes'
```

输出应该类似：

```
nginx binary: /usr/sbin/nginx
/etc/nginx/conf.d/videa-https.conf: insert at line 3
    |     listen 443 ssl ...
```

确认是 443 的 server 块再执行：

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 apply.py routes --apply'
```

脚本会：备份原配置 → 写片段 `conf.d/qrvidea-retired-routes.conf` → 在 443 块里插一行 `include` → `nginx -t` → 通过才 `nginx -s reload`。
`nginx -t` 不通过会自动把配置还原并跳过 reload（输出 `NGINX_TEST_FAILED`），站点不受影响。

撤回：

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 apply.py routes --rollback'
```

如果 `nginx binary: NOT FOUND`，说明网关跑在容器里，脚本不会碰它，需要你按容器内路径手动加（同一段配置内容）。

## 上线后自查

1. 首页 `curl -s https://videa.qrveo.com/ | grep retired-routes` 应有命中
2. 打开 `https://videa.qrveo.com/app/`，左侧栏顶部 logo 正常显示（DevTools 里不再有 `/images/qrvidea.svg` 404）
3. 访问 `https://videa.qrveo.com/trial` → 回首页（装了 nginx 是 302，没装是 JS 跳转）
4. 手机扫码看图片/视频仍正常（上一版功能，本次未改动）

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201 && sudo python3 -u apply.py rollback'
```

只恢复 site 的 6 个文件与 admin 目录并重启，不动 nginx（nginx 用 `routes --rollback` 单独撤回）。

## 已知遗留

- 后台 `<title>` 仍是西语文案（`Escanea y reproduce`），本次未改。
- 音频/文件类型仍是本机预览，扫码不跨设备（服务端只收视频与图片）。
