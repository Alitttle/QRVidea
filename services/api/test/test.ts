import ffmpeg from 'fluent-ffmpeg';

const sourceUrl = 'https://ksway-vod-src-1304028096.cos.na-siliconvalley.myqcloud.com/uploadvideo/20260622/k1aa93ba48cad2c22fcdf55d51e1e9b1.mp4';

ffmpeg.ffprobe(sourceUrl, (err, info) => {
  console.log('err', err);
  console.log('info', info);
});