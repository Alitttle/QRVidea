# 2026-12-01e 上线包：视频管理页响应式布局

对应提交 `348f8a2`（搭档）。只动后台产物，site / api 不重启。

## 改了什么

| 文件 | 说明 |
| --- | --- |
| `secure-video/components/video-list.vue`（175 行） | 视频列表在窄屏下的布局：工具栏换行、表格横向滚动、操作按钮不溢出 |
| `secure-video/index.vue`、`upload-video/index.vue`、`video-edit.vue`、`qr-code/index.vue`、`video-recycle-bin/index.vue` | 各子页面的容器内边距与栅格在小屏下的调整 |
| `secure-category/index.vue`、`category-dialog.vue`、`user-video-category/index.vue` | 分类页与弹窗的响应式 |
| `layout/components/app-main.vue`、`styles/polyv-ui-overrides.scss` | 主内容区内边距、组件库在窄屏下的覆盖样式 |
| `intl/locales/{zh_CN,es_ES,en_US}.json` | 各补 1 条文案 |

## 三步命令（WSL）

```bash
# 1. 上传（约 11.7 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261201e && \
tar czf - admin.tar.gz apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261201e && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261201e && ls -l ~/apps/qrvidea/incoming/hotfix-20261201e'

# 2. 预检（只读）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201e && sudo python3 apply.py status'

# 3. 执行
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201e && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

只有 admin 容器重启（约 10 秒），官网和 API 不受影响。

成功标志：

```
CHECK     admin_app   OK status=200
CHECK     site_home   OK status=200
CHECK     api_captcha OK status=200
DEPLOYED_OK
```

## 上线后怎么验

1. 电脑浏览器把窗口拖窄到 ~480px，或手机打开 `https://videa.qrveo.com/app/`
2. 进「视频」页：列表不横向溢出，工具栏按钮能换行，操作列可点
3. 进「视频分类」、上传页、编辑页、二维码页，确认没有元素被裁掉
4. 桌面宽屏下布局不应回退（对比改之前）

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201e && sudo python3 -u apply.py rollback'
```

只恢复 admin 目录并重启，备份在
`/home/videaadmin/apps/qrvidea/releases/hotfix-20261201e/backup/admin.tar.gz`。
