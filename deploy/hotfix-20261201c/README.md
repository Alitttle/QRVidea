# 2026-12-01c 上线包：转码状态实时刷新 + SCF 结果立即生效

对应提交 `e80b432`（搭档）。

## 这次改了什么

| 位置 | 文件 | 说明 |
| --- | --- | --- |
| 后台 | `use-video-list.ts` | 列表里存在处理中状态（5/6/10/20–26/70/72/75）时，每 **2 秒**静默刷新一次；页面隐藏、已有请求在飞、或没有处理中的视频时自动停；用版本号防止迟到的轮询覆盖新翻页/新搜索的结果 |
| 后台 | `secure-video.ts`、`request/index.ts`、`request-error-message.ts` | 请求层新增 `suppressErrorToast`，后台轮询失败不再弹错（列表保持上一次内容，下个周期重试） |
| API | `scf-transcode.service.ts` | SCF 回调写库成功后**立即触发一次结果应用**，不再等定时器，回调响应不被阻塞；失败只记日志，任务仍保留 |

用户感受：上传后不用手动刷新页面，状态会自己从「转码中」跳到完成。

## 三条命令（WSL）

```bash
# 1. 上传（约 13 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261201c && \
tar czf - *.tar.gz apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261201c && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261201c && ls -l ~/apps/qrvidea/incoming/hotfix-20261201c'

# 2. 预检（只读）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201c && sudo python3 apply.py status'

# 3. 执行（备份 → 替换 → 重启 admin/api → 公网验收，失败自动回滚）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201c && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

site 容器不动，官网不受影响；后台和 API 各中断十几秒。

成功标志：

```
MODE      auto_publish=ON          # 上一版规则仍然生效
CHECK     admin_app   OK status=200
CHECK     api_captcha OK status=200
CHECK     site_home   OK status=200
DEPLOYED_OK
```

## 上线后怎么验

1. 后台「视频」页上传一个短视频，停在列表页不要刷新
2. 状态应该在几秒内自己从「转码中/处理中」变成完成——这是本次的核心改动
3. 全程不应弹出红色的请求失败提示（轮询失败只静默重试）
4. 扫码仍能播放（上一版自动发布 + 图片分享未受影响）

如果状态一直不动，先看浏览器 Network 里 `video` 列表接口是否还在 2 秒一次地请求；没有请求说明列表里没有「处理中」的记录，属于正常不动。

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201c && sudo python3 -u apply.py rollback'
```

恢复 admin 与 api 两处文件并重启，不动数据库、存储与网关。

## 小提示

- 2 秒轮询只在「有视频正在处理」时发生，处理完自动停，不会持续打接口。
- 浏览器标签页切到后台时会暂停轮询，切回来再继续。
