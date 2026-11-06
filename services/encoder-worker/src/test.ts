import axios from 'axios';

axios.post('https://test-api.kingswayvideo.com/vod/encoder/encode-video-callback', {
  id: '8b6dc260-d127-11ee-8d95-4302caf9d077',
  width: 640,
  height: 480,
  vedioBitrate: 400,
  audioBitrate: 120,
  url: 'https://ksway-vod-mp4-1304028096.cos.na-siliconvalley.myqcloud.com/vod/mp4/KRNFK2e1/8b6dc260-d127-11ee-8d95-4302caf9d077/480.mp4',
  size: 24234476,
}, {
  headers: {
    Authorization: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6Iua1i-ivleinhumikee8lueggSIsInVzZXJJZCI6InRQOUloNUlGIiwicm9sZSI6Im1hbmFnZXIiLCJqd3RUeXBlIjoiaW50ZXJuYWwiLCJpYXQiOjE3MDg1ODUzNDV9.2p-lVQv90lfG5js7AMKXfFiyBd0d9UayeojIBbwGOXM`,
    // ...form.getHeaders(),
  },
}).then(res => {
  console.log({ type: 'encoderDone', res });
}).catch(err => {
  console.log({ type: 'encoderDone', err });
});