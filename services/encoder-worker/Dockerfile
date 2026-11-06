FROM node:20.11.1

ENV TZ='Asia/Shanghai'

RUN echo 'deb http://mirrors.ustc.edu.cn/debian/ buster main' >/etc/apt/sources.list;\
  echo 'deb-src http://mirrors.ustc.edu.cn/debian/ buster main' >> /etc/apt/sources.list; \
  echo 'deb http://mirrors.ustc.edu.cn/debian-security buster/updates main' >> /etc/apt/sources.list; \
  echo 'deb-src http://mirrors.ustc.edu.cn/debian-security buster/updates main' >> /etc/apt/sources.list; \
  echo 'deb http://mirrors.ustc.edu.cn/debian/ buster-updates main' >> /etc/apt/sources.list; \
  echo 'deb-src http://mirrors.ustc.edu.cn/debian/ buster-updates main' >> /etc/apt/sources.list ;\
  apt-get -y update; \
  apt-get install -y ffmpeg 

WORKDIR /data/global-vod-encoder

COPY . .

RUN npm conf set registry https://registry.npmmirror.com; \
  npm install; \
  npm run build; \
  echo “Asia/Shanghai” > /etc/timezone; \
  cp /usr/share/zoneinfo/Asia/Shanghai /etc/localtime

# EXPOSE 9000

# 视频资源地址
ENV sourceUrl=$sourceUrl
# 原视频的编码格式
ENV codecName=$codecName
# 原视频的名称
ENV sourceName=$sourceName
# 转码后的视频码率
ENV vedioBitrate=$vedioBitrate
# 转码后的音频码率
ENV audioBitrate=$audioBitrate
# 转码后的宽度
ENV width=$width
# 转码后的高度
ENV height=$height
# 转码后的id
ENV id=$id
# 是否需要转码
ENV toEncode=$toEncode
# 环境（运行时可覆盖；私有化默认 production）
ENV NODE_ENV=production
# 存储：cos（云端默认）| rustfs（私有化）
ENV STORAGE_PROVIDER=cos
# Compose 常驻 worker：QUEUE_CONSUMER=1 或 ENCODER_MODE=queue-worker
ENV QUEUE_CONSUMER=
ENV ENCODER_MODE=
# 账号id
ENV accountId=$accountId
# token
ENV token=$token
# 失败次数
ENV failCount=$failCount
# 开始进度
ENV startProgress=$startProgress
# 视频时长
ENV duration=$duration
# 是否生成雪碧图
ENV generateSprite=$generateSprite
# 是否只生成雪碧图
ENV onlyGenerateSprite=$onlyGenerateSprite
# job 名称
ENV jobName=$jobName
# 序号
ENV index=$index
# 类型
ENV isMergeVideo=$isMergeVideo
# 合并数据
ENV mp4Urls=$mp4Urls
# 背景音乐
ENV musicUrl=$musicUrl
# 背景音乐音量大小
ENV musicVolume=$musicVolume
# 导出的文件夹id
ENV folderId=$folderId
# 用户id
ENV userId=$userId
# 项目id
ENV projectId=$projectId
# 质量
ENV quality=$quality

CMD [ "node", "./dist/app.js" ]