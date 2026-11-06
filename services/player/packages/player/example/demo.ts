import KPlayer from '../index.ts'
// import KPlayer from '../dist/esm/kplayer.js'

window.onload = () => {
  init();
}


function init() {
  (window as any).player = new KPlayer('.box', {
    autoplay: false,
    volume: 0.7,
    width: '100%',
    height: '100%',
    // fixedRatio: '16 / 9',
    // preload: 'none',
    // source: 'https://stream7.iqilu.com/10339/article/202002/18/2fca1c77730e54c7b500573c2437003f.mp4',
    // source: 'http://clips.vorwaerts-gmbh.de/big_buck_bunny.mp4',
    // source: 'https://live-video-ws.kingswayvideo.com/live/lQPYmco7/dba147a0-dac0-11ee-a0a2-97d961c17497/dba147a0-dac0-11ee-a0a2-97d961c17497-20240308140103.mp4/index.m3u8'
    // source: 'https://video-hls.kingswayvideo.com/lQPYmco7/730a75c0f8/268_480.mp4/index.m3u8',
    // 4k
    // source: 'https://video-hls.kingswayvideo.com/lQPYmco7/0fa9cb00f8/1280_720.mp4/index.m3u8',
    // source: 'https://playertest.polyv.net/player2/lijunyu/m3u8-lang/1920_1080_0/test-Chinese.m3u8',
    // source: 'https://video.kingswayvideo.com/101160411447946835957/c9f8435044/1920_1080_1.mp4/English.m3u8',
    // source: 'https://video.kingswayvideo.com/101160411447946835957/efc05d4044/1920_1080_1.mp4/index.m3u8',
    source: 'https://video.kingswayvideo.com/ugplsoje/d3582ec097/368_640_1.mp4/index.m3u8',
    // poster: "https://video.kingswayvideo.com/thumb//lQPYmco7/vod/video/55li8hj02r.mp4/thumb-0-w640.jpg",
    poster: 'https://static.kingswayvideo.com/ugplsoje/vod/d3582ec097/cover.jpg',
    popoverPlay: true,
    // sizeProp: 16 / 9,
    sizeProp: 9 / 16,
    // forceMobile: true,
    // poster: 'https://liveimages.videocc.net/uploaded/images/2023/06/glyo2fc2ud.png',
  }, () => {
  })
}
