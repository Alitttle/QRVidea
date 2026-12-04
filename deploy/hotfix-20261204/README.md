# 2026-12-04 上线包：手机端登录弹层 + 生成器标签顺序

对应提交 `df15ca3`（搭档）。只动后台产物，site / api 不重启。

## 改了什么

| 文件 | 说明 |
| --- | --- |
| `pages/home/auth-entry-modal.vue` | 手机端（≤760px）从 `?from=site-a`、`?auth=...` 这类入口地址进入时**不再自动弹出登录框**，避免一进来就被弹窗盖住内容；用户自己点「登录/注册」仍然正常打开；桌面端行为不变。桌面窗口缩到手机宽度时，之前自动弹出的框会自动收起 |
| `pages/overview/components/HomeGeneratorStudio.vue` | 生成器标签顺序改为 **视频 / 图片 / 链接 / 音频 / 文件**，默认停在「视频」 |

上一版的图片、视频服务端分享逻辑没有改动。

## 三步命令（WSL）

```bash
# 1. 上传（约 11.7 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261204 && \
tar czf - admin.tar.gz apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261204 && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261204 && ls -l ~/apps/qrvidea/incoming/hotfix-20261204'

# 2. 预检（只读）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261204 && sudo python3 apply.py status'

# 3. 执行
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261204 && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

admin 重启约 10 秒，官网与 API 不受影响。成功标志 `DEPLOYED_OK`，三项检查全 OK。

## 上线后怎么验

1. 手机打开 `https://videa.qrveo.com/app/#/`（或从官网点「Crear mi primer QR」跳过来）——**不应自动弹登录框**
2. 手动点「登录/注册」→ 弹层正常出现、正常提交
3. 概览页生成器：标签顺序是 视频 / 图片 / 链接 / 音频 / 文件，默认停在「视频」
4. 桌面端打开同样的入口地址 → 仍会弹出登录框（行为保持）
5. 选图片生成二维码，扫码仍能看图（上一版功能）

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261204 && sudo python3 -u apply.py rollback'
```
