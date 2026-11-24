# QRVidea Hero V4

独立的西班牙语 Three.js 首屏原型。网页、字体、三维引擎、二维码和预览媒体均随目录提供。正常体验无需登录、构建、安装 npm 依赖或配置环境变量。

开发基线是 `3a486eeb9a8c72f00b76aa6700e14f6f3de00c2f`。Demo 使用本地分支 `codex/hero-v4-demo` 留存检查点，当前工作树继续使用原分支。文件范围可通过 `git diff --name-status 3a486ee..codex/hero-v4-demo` 核对。

[双端截图、性能与验收结果](验收报告.md)

## 打开

在项目根目录使用 Node.js 22 运行：

```powershell
node .\demos\hero-v4\serve.mjs
```

电脑打开 [Hero Demo](http://127.0.0.1:4390/hero-demo/)。手机与电脑连同一 Wi-Fi，在手机浏览器输入终端显示的 **WLAN IPv4** 对应地址。此次验证所在网络的地址是 [手机预览](http://10.179.244.103:4390/hero-demo/)，切换无线网络后地址可能变化。同网设备需要能够互访 TCP 4390。虚拟机或 WSL 网卡的地址通常不适用于手机。服务只提供 `hero-demo/` 内的静态资源，支持视频分段读取；直接双击 HTML 无法加载 ES 模块。

## 怎样体验

| 操作 | 页面响应 |
| --- | --- |
| 桌面移动指针、悬停物件 | 场景轻微视差，对应物件靠前，标签突出。 |
| 点击视频屏、叠放的相片、头戴耳机或折角文件，或用 Tab 选择标签后回车 | 分别打开实拍短片、摄影作品、10 秒音频「Brisa」或 PDF 文档。弹窗可关闭，媒体仅在预览中按需载入。 |
| 进入 Hero 后自然向下滚动 | 首次出现时物件开始收拢，滚动推进剩余路程；四件内容在码的周围停稳。 |
| 点击中央 QR 或「Ver ejemplo」 | 进入同一组四种内容的示例，可放大查看真实演示码并逐项打开媒体。 |
| 手机上点物件、再点一次 | 第一次聚焦，第二次打开。左右滑动轮选，竖滑可继续浏览。场景下方的文字按钮支持单击直达。 |
| 「Crear mi primer QR」或导航「Crear QR」 | 输入 HTTP(S) 链接，在浏览器本地生成可下载的 PNG。这项操作不上传文件，也不在正式平台创建记录。 |
| 「Vista 2D」 | 手工切换到轻量版本。[轻量预览](http://127.0.0.1:4390/hero-demo/?mode=2d) 可直接进入。缺少 WebGL 或运行中丢失上下文会自动降级。手机在场景可见且未开弹窗时，预热 2 秒后连续三个采样窗口低于 10 FPS，也会切到 2D。此时可手动点「Vista 3D」恢复。 |

导航中的试用、套餐、行业案例、登录和自定义页入口沿用官网目的地，点击会离开本地 Demo。三维内容汇聚、悬浮和高光属于视觉叙事。用户上传、发布及账户操作由现有产品提供。

## 二维码

场景编码固定的本地示例地址 `http://localhost:4390/hero-demo/#example`，采用纠错等级 M、29 × 29 个模块、四模块静区。贴图分辨率 592 × 592。用项目中已有的 qrcode-generator 1.5.2 生成矩阵，三维核心、2D 核心和聚焦弹窗引用同一份数据。这个地址在手机上指向手机自身，页面已标明本地 DEMO 不适用于真实跨设备扫码。手机可通过局域网地址直接体验「Ver ejemplo」。本地生成器可对用户输入的其他链接独立编码。

## 文件清单

| 位置 | 内容 |
| --- | --- |
| `serve.mjs` | 自包含的只读 HTTP 服务，支持压缩、HEAD 和单段 Range。 |
| `hero-demo/index.html`、`hero.css` | 独立路由、品牌导航、指定文案、桌面与竖屏布局、2D 物件。 |
| `hero-demo/hero.js` | 场景生命周期、双端输入、滚动、无障碍交互、轻量模式、浏览器本地二维码生成。 |
| `hero-demo/scene.js`、`geometry.js` | Three.js 相机、构图、逐帧动画、射线命中、材质及五组模型。 |
| `hero-demo/media.js`、`assets/preview.css` | 四种媒体及聚合示例的预览弹窗。 |
| `hero-demo/assets/` | 用户背景图的同尺寸 WebP、官网 Logo 和 Manrope 字体及许可、真实二维码、视频与封面、照片、音频和 PDF 及页预览。 |
| `hero-demo/vendor/` | Three.js 0.180.0 两份浏览器 ES 模块和 MIT 许可，复用的 qrcode-generator（源内含许可声明）。 |
| `qa/`、`evidence/` | 浏览器验收脚本、各环境实测数据与全页截图。 |

复验时保持 Demo 服务运行，使用装有 Playwright、Pillow、zxing-cpp 的 Python 环境运行 `python demos/hero-v4/qa/verify.py`。测试调用已安装的 Google Chrome 以及与该 Playwright 版本匹配的 WebKit。运行网页本身只需要 Node.js 和浏览器。

原背景为用户提供的 `梦幻流光玻璃波纹背景.png`，原图 SHA-256 为 `b99967347097581f0337330144fe70f432db27b1b16850fdd9f316f2c092b9fb`。页面沿用原构图、光影和色彩，前景模型、标签与按钮单独渲染。视觉参照包括项目 `welcome.html`、官网品牌资产和同目录素材 `hero修改预览图.png`。未找到可单独确认的 Hero V3 与最新 Desktop + Mobile 效果图文件。

Logo 和 favicon 取自官网 `qrvidea.svg` 内嵌的原始位图。视频使用 MDN 的 CC0 花朵延时实拍，封面从实际交付的 MP4 提帧。照片及 PDF 插图沿用项目媒体库。音频为 Demo 制作的十秒器乐。来源说明见 `hero-demo/media.js`。引擎原生解码失败时，视频可选择播放原片按 8 FPS 抽取的 40 帧，音频可下载原始 MP3。逐帧预览资源仅在用户选择时加载。

## 停止与移除

前台启动后按 **Ctrl+C**。如果使用本次已启动的隐藏预览服务，可在 PowerShell 执行下面的命令。它只会停止命令行与本目录服务脚本匹配的 Node 进程：

```powershell
$demo = (Resolve-Path '.\demos\hero-v4\serve.mjs').Path
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine.Contains($demo) } |
  ForEach-Object { Stop-Process -Id $_.ProcessId }
```

停止后，移走或删除本仓库中的 `demos/hero-v4/` 即可移除本地预览。独立分支 `codex/hero-v4-demo` 保留整套 Demo 的 Git 检查点；也可以从该分支恢复目录。正式首页、其他官网模块及后端应用均无需回滚。
