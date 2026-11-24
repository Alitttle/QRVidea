# QRVidea 网站自动化测试

用 Python、pytest 和 Playwright 验证 QRVidea 的公开使用路径。从首页进入功能介绍，在模拟触屏视口打开帮助中心，检查匿名访客权限，并用授权测试视频验证播放和跳转。

## 用例

| 文件 | 覆盖场景 |
| --- | --- |
| `tests/test_public_site.py` | 首页锚点、英文与中文刷新保留、手机菜单、FAQ 展开和搜索、套餐／试用／案例三页的正文加载 |
| `tests/test_guest_access.py` | 商家入口和超管入口的访客跳转、两个管理接口的匿名访问限制 |
| `tests/test_guest_video.py` | 点击播放后媒体时间推进，改变播放位置后继续播放 |

每条浏览器用例都用独立会话，避免登录状态和语言设置互相影响。两种语言、三个正文页面及两个后台接口通过参数化共享测试逻辑。正文用例等待实际内容显示，外层页面的 HTTP 200 不能通过该断言。

## 在 Windows 上运行

在仓库根目录打开 PowerShell。推荐使用 Python 3.12 和已安装的 Chrome。

```powershell
Set-Location tools/website-qa
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest --browser-channel chrome --junitxml=artifacts/junit.xml
```

默认目标来自 `pytest.ini`。测试其他阶段的 QRVidea 实例时，可以加 `--base-url https://你的测试域名`。也可以安装 Playwright Chromium 后运行，届时省略 `--browser-channel chrome`。

播放用例使用公开、明确允许测试的短片。将下面的地址替换为同一测试站点上的授权观看页，再执行 pytest。测试视频标题可选填。未设置地址时，两个播放用例会明确跳过。

```powershell
$env:QRVIDEA_QA_VIDEO_URL = 'https://videa.qrveo.com/watch/videos/你的测试视频ID'
$env:QRVIDEA_QA_VIDEO_TITLE = '你的测试视频标题'
.\.venv\Scripts\python.exe -m pytest --browser-channel chrome tests/test_guest_video.py
```

所有用例以游客身份运行。测试覆盖浏览器访问、语言切换、查阅帮助及播放操作。播放位置通过媒体 API 设置，移动端使用 390 像素触屏模拟。

## 查看失败和复测

运行时会在终端列出失败的独立用例 ID，失败截图保存至 `artifacts/browser`。使用上面的 `--junitxml` 参数可把执行结果保存为 XML。要复测某个模块，可以传入其文件，或通过 `-k` 筛选。

```powershell
.\.venv\Scripts\python.exe -m pytest --browser-channel chrome -k solution_page
```

与他人分享截图、日志前，检查其中是否包含测试视频的真实地址。可以用报告中的用例名和测试目标说明问题。

## 本次实跑记录

2026 年 11 月 20 日，Python 3.12、pytest 8.4.2、Playwright 1.56.0，使用本机 Chrome 访问 QRVidea 线上站点及一段经授权的 12 秒测试视频。

| 模块 | 条数 | 通过 | 失败 |
| --- | ---: | ---: | ---: |
| 官网导航、多语言、FAQ、嵌入正文 | 9 | 6 | 3 |
| 商家与审核入口、访客接口权限 | 4 | 4 | 0 |
| 首次触屏起播、就绪后的进度跳转 | 2 | 1 | 1 |
| 合计 | 15 | 11 | 4 |

- 套餐、试用、案例的外层页面可以访问，浏览器报告同一条 `frame-src` 策略拦截正文。三个用例保留各自的复测入口，记录为同一个页面缺陷。
- 触屏模拟中，首次点击播放后视频停在 0 秒。对照排查中，等媒体就绪再次点击能够起播。进度用例从播放器已就绪的状态检查 `seeked` 事件、落点和后续时间推进，专项复跑通过。首次点击的表现仍需真机复核。
- 表格采用每条用例最近一次观测。全量执行见 [junit.xml](artifacts/junit.xml)，视频专项复跑见 [junit-video.xml](artifacts/junit-video.xml)。全量报告中的两条视频结果来自升级进度断言与就绪条件前，视频模块以专项复跑为准。

## 简历可用表述

**QRVidea 网站 Web 自动化测试**　基于 Python、pytest 和 Playwright 编写 15 条浏览器与接口用例，使用 fixture 隔离会话、模拟移动视口，通过参数化验证多语言、公开页面和管理入口。读取媒体播放状态及进度，验证游客起播、进度跳转与继续播放。结合失败截图和 JUnit 报告定位正文加载异常并支持复测。
