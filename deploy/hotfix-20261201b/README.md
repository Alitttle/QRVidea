# 2026-12-01b 上线包：转码完成后自动发布视频

对应提交 `d61a059`（搭档）。

## 这次改了什么

`services/api/src/encoder/encoder.service.ts` 里，转码完成的落库逻辑从「一律置为待审核」改成按部署模式分流：

```ts
deployMode === 'private' && QRVIDEA_MODERATION_ENABLED !== 'true'
  ? VideoPoolStatus.PUBLISHED      // 私有化且未开审核：直接发布
  : VideoPoolStatus.WAITING_REVIEW // 否则仍进审核队列
```

另外两处配套：

- `video.service.ts`：`allowStatus()` 把 `FORBIDDEN` 也算作不可用，避免被拒/封禁的视频在状态判断里被当成可用。
- `encoder.service.ts`：状态更新加了白名单条件（只允许从处理中/失败推进），所以迟到的转码回调不会把已删除、已驳回、已封禁的视频「复活」。

这解释了之前「上传视频后扫码看不了」的另一半原因：**私有化环境没有审核入口，视频转完一直停在待审核，前端不认为它可播放**。部署后转码完就直接发布。

## 前提：容器里必须是私有化模式

新逻辑要求 api 容器满足两个条件，`apply.py` 会打印出来：

| 变量 | 期望 | 说明 |
| --- | --- | --- |
| `DEPLOY_MODE` | `private` | 不是 private 就仍走审核流程 |
| `QRVIDEA_MODERATION_ENABLED` | 空或不是 `true` | 打开审核就仍进待审 |

预检会输出一行 `MODE auto_publish=ON/OFF`。如果是 `OFF`，先确认是不是有意为之；要开启就在 compose 的 api 服务加 `DEPLOY_MODE=private`（并保持 `QRVIDEA_MODERATION_ENABLED=false`），重启容器后再跑 apply。

## 两条命令（WSL）

```bash
# 1. 上传（约 1.2 MB）
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261201b && \
tar czf - api.tar.gz apply.py | ssh videa \
  'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261201b && tar xzf - -C ~/apps/qrvidea/incoming/hotfix-20261201b && ls -l ~/apps/qrvidea/incoming/hotfix-20261201b'

# 2. 预检（只读）→ 确认 MODE auto_publish=ON
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201b && sudo python3 apply.py status'

# 3. 执行（备份旧 dist → 替换 → 重启 api → 公网验收，失败自动回滚）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201b && sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

只有 **api** 容器会重启，官网和后台不受影响；API 会中断约 10–20 秒。

成功标志：

```
MODE      auto_publish=ON
CHECK     api_captcha OK status=200
CHECK     site_home   OK status=200
CHECK     admin_app   OK status=200
DEPLOYED_OK
```

## 上线后怎么验

1. 后台 → 上传一个短视频（mp4）
2. 等状态从「处理中」变为完成——**这次应该直接是已发布/可播放**，不再停在「待审核」
3. 手机扫码（或视频二维码）应能播放、能拖动进度

如果视频仍停在待审核，把 `apply.log` 里那行 `MODE` 和容器里 `DEPLOY_MODE` 的实际值贴我。

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261201b && sudo python3 -u apply.py rollback'
```

只恢复 api 的 dist 并重启，不动数据库、存储与网关。备份在
`/home/videaadmin/apps/qrvidea/releases/hotfix-20261201b/backup/api.tar.gz`。

## 已知影响

- 部署后**新上传**的视频会自动发布；已经卡在「待审核」的历史视频不会自动转状态，需要手动发布一次（或后续加一个一次性修数据脚本）。
- 审核功能本身没删，打开 `QRVIDEA_MODERATION_ENABLED=true` 就回到待审流程。
