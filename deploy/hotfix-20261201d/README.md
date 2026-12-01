# 2026-12-01d 上线包：手机端布局 + 登录/上传流程本地化

对应提交 `3b76256`（搭档）。

## 这次改了什么

| 位置 | 文件 | 说明 |
| --- | --- | --- |
| 官网 | `backend.js` | 登录入口统一由它绑定：先给 `a[data-auth-entry]` 写上跳转地址（中键/新标签也能用），点击时再拦截；修掉之前 `welcome.js` 里重复绑定的问题 |
| 官网 | `welcome.js` | 删除旧的 `data-auth-entry` 绑定逻辑（交给 backend.js），避免一次点击弹两次 |
| 官网 | `welcome.html`、`solutions.html`、`faq/index.html` | 缓存串升到 `20261201-auth-modal-links`，确保手机拿到新脚本 |
| 后台 | `HomeGeneratorStudio.vue`、`home-gen-copy.ts`、`home.scss` | 工作台手机端布局；错误提示从「固定西语文案」改成按当前语言取的 key；读文件失败也有提示 |
| 后台 | `format-request-error-message.ts` | 请求错误文案本地化（支持传入 locale） |
| 后台 | `auth-entry-modal.vue` | 登录弹层手机端适配 + 本地化 |

上一版的图片/视频服务端分享逻辑没有改动（`uploadSharedMedia` 仍在用）。

## 三条命令（WSL）

```bash
# 1. 上传（约 12 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261201d && \
tar czf - *.tar.gz apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261201d && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261201d && ls -l ~/apps/qrvidea/incoming/hotfix-20261201d'

# 2. 预检（只读）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201d && sudo python3 apply.py status'

# 3. 执行（备份 → 替换 → 重启 site/admin → 验收，失败自动回滚）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201d && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

site 和 admin 各中断几秒；api 不动。

成功标志：

```
CHECK     site_home   OK status=200   # 首页已引用 backend.js?v=20261201-auth-modal-links
CHECK     admin_app   OK status=200
CHECK     api_captcha OK status=200
DEPLOYED_OK
```

## 上线后怎么验

1. **手机**打开 `https://videa.qrveo.com/`，点「Crear mi primer QR」——应正常跳登录/试用，不再点不动或弹两次
2. **手机**打开 `https://videa.qrveo.com/app/`，工作台布局不挤压、按钮可点
3. 桌面端「概览 → 图像二维码」仍能生成并扫码看图（上一版功能）
4. 后台报错提示跟随界面语言（中文界面出错显示中文）

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201d && sudo python3 -u apply.py rollback'
```

## 备注

- 这批改动只涉及前端，数据库、存储、网关都没动。
- 后台 `<title>` 仍是西语文案，本次未改。
