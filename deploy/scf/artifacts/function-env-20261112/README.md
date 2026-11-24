# QRVidea SCF 环境变量修复包

本包用于修复腾讯云 SCF 保留 `SCF_` 前缀导致的函数配置问题。函数端自定义变量统一改为 `QRVIDEA_*`，并控制每个值不超过 64 字节；网站 API 原有的 `SCF_SECRET_ID`、`SCF_SECRET_KEY` 和 `SCF_CALLBACK_SECRET` 名称不变。

## 文件

- `prepare-storage.py`：创建或复用 RustFS 专用身份，完成公网签名读写探测后生成 `private/function.env`。
- `apply-function-env.py`：通过腾讯云 SCF API 更新代码包、读取并合并函数环境变量，再回读验证；只打印变量数量和 RequestId。
- `qrvidea-scf-transcoder.zip`：当前正式函数代码包，入口 `index.main_handler`。
- `index.single.js`：控制台单文件版本，与 ZIP 使用同一套 `QRVIDEA_*` 配置。
- `SHA256SUMS`：本包文件完整性校验。

## 在服务器执行

把本 ZIP 上传到：

```text
/home/videaadmin/apps/qrvidea/incoming/scf-20261112-r1/
```

在服务器的该目录执行：

```bash
sha256sum --check --quiet SHA256SUMS
sudo python3 -u prepare-storage.py 2>&1 | tee prepare-storage.log
```

只有看到 `STORAGE_READY` 后再继续。随后用子账号自己的腾讯云 API 密钥进行预检：

```bash
python3 -u apply-function-env.py private/function.env --code qrvidea-scf-transcoder.zip --dry-run
```

`--dry-run` 会校验本地 ZIP 和环境文件，并调用 `GetFunction` 比较变量，不修改云端。确认输出 `DRY_RUN_OK` 后正式应用：

```bash
python3 -u apply-function-env.py private/function.env --code qrvidea-scf-transcoder.zip
```

脚本会在交互终端中隐藏读取 SecretId 和 SecretKey。不要使用 `SCF_` 开头的变量名，不要把 `function.env` 上传到 Git、聊天或函数 ZIP。

成功时应输出：

```text
FUNCTION_READY
FUNCTION_ENV_APPLIED
FUNCTION_CODE_APPLIED
```

如果输出 `FUNCTION_ENV_FAILED`，通常是当前子账号没有目标函数的 `scf:GetFunction`、`scf:UpdateFunctionConfiguration` 或 `scf:UpdateFunctionCode` 权限；脚本不会打印密钥或变量值。
