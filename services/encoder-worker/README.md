## 伪直播推流及广播ppt画笔数据
> 开始伪直播，通过`ffmpeg`模块推送准备好的录制视频到指定的推流地址，同时根据推流时间广播`ppt`画笔数据。

#### node版本，v14.15.4
### 一、构建
```
npm ci
npm run build
```
#### 本地调试
```
npm run debug
```
### 二、启动项目
#### 建立docker镜像
```
docker build . -t yangxigui/pseudolive
```
#### 运行docker
```
docker run -e sourceUrl=http://vedio/source -e outputUrl=rtmp://push-c1.videocc.net/recordf/1c6dc3c66620190228231559420 -it --rm yangxigui/pseudolive
```
### 三、参数说明
| 参数名称 | 说明 | 类型 | 默认值 |
| ------ | ------ | ------ | ------|
| sourceUrl | 录制视频的本地地址 | string | ./source/test.mp4 |
| codecName | 原视频的编码格式 | string | h264 |
| sourceName | 原视频的名称 | string | test.mp4 |
| vedioBitrate | 转码后的视频码率 | number | 1000 |
| audioBitrate | 转码后的音频码率 | number | 128 |
| width | 转码后的宽度 | number | 1280 |
| height | 转码后的高度 | number | 720 |
| id | 转码后的id | string | 1c6dc3c66620190228231559420 |
| toEncode | 是否需要转码 | Y/N | Y |
| accountId | 账号id | string | 1c6dc3c66620190228231559420 |
| token | 请求的接口token | string | 1c6dc3c66620190228231559420 |
| failCount | 失败次数 | number | 0 |
| startProgress | 开始进度 | number | 20 |
| duration | 视频时长 | number | 0 |
| generateSprite | 是否需要生成sprite | Y/N | Y |
| onlyGenerateSprite | 是否只生成sprite | Y/N | N |
| jobName | 任务名称 | string | 1c6dc3c66620190228231559420 |
| index | 序号 | number | 0 |
| isMergeVideo | 合并视频 | Y/N | N |
| mp4Url | 视频地址 | string[] | [] |
| musicUrl | 音乐地址 | string |
| musicVolume | 音乐音量 | number | 1 |
| folderId | 文件夹ID | number |
| userId | 用户ID | string |
