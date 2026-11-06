import ffmpeg from 'fluent-ffmpeg';
import * as path from 'path';

// const originPath = 'https://kingsway-static-1304028096.cos.na-siliconvalley.myqcloud.com/101160411447946835957/vod/video/recorded-video-1730797753271.webm';
// const outputUrl = 'o.mp4'

// ffmpeg(originPath).addOptions([
//   '-codec copy',
// ]).on('start', function (commandLine) {
//   console.log('ffmpeg 命令: ', commandLine);
// }).on('stderr', (stderrLine) => {
//   console.log(stderrLine)
// }).on('progress', (progress) => {
//   console.log('Processing: ' + progress.percent + '% done');
//   console.log(progress.percent * 0.7 + 20);
// }).on('error', (err) => {
//   console.log('Cannot process video: ' + err.message);
// }).output(outputUrl).on('end', () => {
//   console.log('end.....');
// }).run();;

async function getVideoInfo(url: string) {
  const videoInfo = await new Promise<ffmpeg.FfprobeData>((resolve) =>
    ffmpeg.ffprobe(url, (err, info) => resolve(info)),
  );
  if (!videoInfo) {
    return;
  }
  const { streams, format } = videoInfo;
  const videoStream = streams.find((v) => v.codec_type === 'video');
  const audioStream = streams.find((v) => v.codec_type === 'audio');
  const videoDuration = Number(String(videoStream?.duration));
  const audioDuration = Number(String(audioStream?.duration));
  if (isNaN(videoDuration) || isNaN(audioDuration)) {
    if (format) {
      const duration = Number(String(format.duration));
      if (isNaN(duration)) {
        return;
      }
      return {
        videoDuration: duration,
        audioDuration: duration
      };
    }
    return;
  }
  return { videoDuration, audioDuration };
}

getVideoInfo(path.join(__dirname, '../output.mp4')).then(console.log);
