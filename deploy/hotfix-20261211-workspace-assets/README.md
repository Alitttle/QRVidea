# QRVidea 工作台样式修复

用于已部署 `hotfix-20261211-guest-direct-upload` 的线上环境。上一包的入口页把主题、布局、试用脚本等六个资源指向了网站根目录。这次只把六处路径改到 `/app/`；保留当前前端代码和容器运行配置，不重启容器。脚本在改动前检查线上资源并备份入口页，改动后核对公网返回的页面。

在本机 WSL 粘贴整段：

```bash
cd /mnt/c/Users/10349/Documents/GitHub/QRVidea/output &&
ssh videa 'mkdir -p ~/apps/qrvidea/incoming/hotfix-20261211-workspace-assets' &&
scp hotfix-20261211-workspace-assets.tar videa:/home/videaadmin/apps/qrvidea/incoming/ &&
ssh -t videa '
  cd ~/apps/qrvidea/incoming &&
  tar -xf hotfix-20261211-workspace-assets.tar -C hotfix-20261211-workspace-assets &&
  cd hotfix-20261211-workspace-assets &&
  sha256sum -c SHA256SUMS &&
  sudo bash apply.sh apply
'
```

看到 `UI_RESTORED_OK` 后，用 `Ctrl+F5` 刷新「快速创建」或用无痕窗口打开。验证原有米白背景和深绿按钮，再尝试免登录上传一张图片。

如需单独撤销本次入口修正：

```bash
ssh -t videa 'cd ~/apps/qrvidea/incoming/hotfix-20261211-workspace-assets && sudo bash apply.sh rollback'
```
