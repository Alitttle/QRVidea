# QRVidea 定时拉取 / 短时签名部署

本文件只描述本轮新增部署。旧版成功函数 `qrveo-mx-encoder-20261108` 不修改。

## 当前产物

- 函数 ZIP：`services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip`，10492 字节，SHA-256 `2db636c2987a09c34b7ca8a0b76c8d785e61a0877798eb53b6b3985735a14d63`。
- 在线编辑器单文件版：`services/scf-transcoder/artifacts/index.single.js`，执行方法同为 `index.main_handler`；不能只把多文件版的 index.js 粘到缺少 lib 的目录。
- 函数变量：`services/scf-transcoder/presigned.env.example` 共8项；回调密钥由现有 API 保留，不重新生成。
- API 运行产物：`services/scf-transcoder/artifacts/api-pull-release`；已上传到服务器 `incoming/scf-pull-20261112-r1`，每个文件摘要校验及12项发布脚本测试通过。上传清单使用 Linux LF 换行。

## 第一步：兼容接口

用户在自己的 WSL 终端执行，口令和 sudo 密码只在终端输入：

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa 'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && sudo python3 -u stage-pull.py stage 2>&1 | tee stage-pull.log'
```

这一步只替换 API 镜像，保留当前 legacy 编码选择，验证本机健康检查、匿名回调401和匿名拉取401，不修改数据库结构、存储身份或旧函数。发现当前 API 镜像与上一轮记录不符会拒绝执行；重复运行遇到已有版本目录也会拒绝，先检查状态，不删除目录重试。

成功末尾应出现 `PULL_API_STAGED` 和 `FUNCTION_CONFIG_READY`。8项变量保存到服务器以下受限文件，由用户在自己的终端查看并填入腾讯云函数配置，不发送到聊天或日志：

```text
/home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1/private/function.env
```

## 第二步：既有函数

上传新版 ZIP 到 `videa-hls-transcode-v2`，执行方法 `index.main_handler`；若控制台编辑器显示旧工作区，重新加载已部署代码，避免把旧工作区误发布。保留既有 Node.js18.15、3072MB、7200秒和 FFmpeg Layer。

推荐模式 `QRVIDEA_STORAGE_MODE=presigned` 不配置 RustFS 访问密钥，也不需要 CAM 调用密钥。不得把 `CHANGE_ME` 当成密钥发布。配置8项变量后测试事件 `{"operation":"preflight"}`，确认实际 Layer 和临时磁盘可用。这个检查不代表网络、转码或播放已经通过。

已创建的 `qrvidea-transcoder-poll-1m` 定时器保持禁用，Cron为 `0 */1 * * * * *`。不需要新增函数URL或扩大CAM权限。

## 第三步：受控切换与验收（尚未执行）

上述两步已实际完成，云端预检请求0be047c4-9810-4335-9050-1fb6dd739c11返回ready。切换脚本已上传并在生产机通过5项测试和摘要校验；尚待实际执行结果。

API切换为 `VOD_ENCODER_BACKEND=scf`、`SCF_DISPATCH_MODE=pull`、`SCF_MAX_CONCURRENT=1`，保留同一个回调密钥。脚本先保存前一份环境和 Compose，再切换并健康检查，失败自动恢复；不启动本机重型编码器：

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa 'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && sudo python3 -u activate-pull.py enable 2>&1 | tee activate-pull.log'
```

成功状态须从实际日志确认 `SCF_PULL_ENABLED`，不要把测试中的同名模拟输出视为切换成功。若需要仅撤销编码选择（保留新API），使用同一脚本的 `rollback` 动作；已有 activation-state.json 时拒绝盲目重复 enable。

先手动 `{"operation":"pull"}` 验证空队列返回 idle，再上传一个受控测试视频、手动拉取，验证真实下载、FFmpeg、分片上传、数据库状态与发布播放。成功后再启用定时器、复测自动领取。手机扫码、失败重试和并发恢复需另外记录，不以本地测试代替。

兼容接口版本可由以下命令回滚到此前 API；只回滚应用，不恢复覆盖客户数据：

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa 'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && sudo python3 -u stage-pull.py rollback'
```
