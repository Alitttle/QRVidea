import { VideoListExtend, WidgetStyleType } from '../index'

// 示例 1: 使用 extendedId
const player1 = new VideoListExtend('#playerContainer1', {
	extendedId: 6909,
	baseConfig: {
		autoplayNext: true,
		apiDomain: 'https://test-mexico.kingswayvideo.com',
		preloadCount: 6,
		limitInContainer: {
			limitPopover: false,
			limitFloat: true
		}
	},
	widgetConfig: {
		onClosedChange: () => {
			console.log('改变了')
		}
	}
})

player1.on('videoChange', (event) => {
	console.log('视频切换:', event)
})

// const options = {
// 	videoList: [
// 		{
// 			classifyVideo_order: 9,
// 			videoId: '365efa10a0',
// 			duration: 13,
// 			thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/50bdaec08c/cover.jpg'
// 		},
// 		{
// 			classifyVideo_order: 8,
// 			videoId: '163378c095',
// 			duration: 497,
// 			thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/365efa10a0/cover.jpg'
// 		}
// 		// {
// 		// 	classifyVideo_order: 7,
// 		// 	videoId: '163378c095',
// 		// 	duration: 50,
// 		// 	thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/163378c095/cover.jpg'
// 		// }
// 	] as any[],
// 	styleType: WidgetStyleType.FLOAT,
// 	styleConfig: {
// 		// ratio: '9:16',
// 		// showPlayButton: true,
// 		// switchButtonColor: '#5c00cb',
// 		// pcColumn: 4,
// 		// mobileColumn: 2,
// 		// enablePictureInPicture: true
// 		playerWindowType: 'horizontal'
// 	},
// 	baseConfig: {
// 		autoplayNext: true,
// 		// initialVideoIndex: 0,
// 		// preloadCount: 2,
// 		useVideoExample: false
// 	}
// }

// // // 示例 2: Swiper 轮播
// const player2 = new VideoListExtend('#playerContainer2', options as any)

// console.log('player2 ===>', player2)

// setTimeout(() => {
// 	options.videoList = [
// 		// 	// 	{
// 		// 	// 		classifyVideo_order: 7,
// 		// 	// 		videoId: '163378c095',
// 		// 	// 		duration: 50,
// 		// 	// 		thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/163378c095/cover.jpg'
// 		// 	// 	},
// 		// 	// 	{
// 		// 	// 		classifyVideo_order: 9,
// 		// 	// 		videoId: '50bdaec08c',
// 		// 	// 		duration: 13,
// 		// 	// 		thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/50bdaec08c/cover.jpg'
// 		// 	// 	},
// 		{
// 			classifyVideo_order: 8,
// 			videoId: '163378c095',
// 			duration: 497,
// 			thumbnailUrl: 'https://static.kingswayvideo.com/ugplsoje/vod/365efa10a0/cover.jpg'
// 		}
// 	]
// 	// options.styleConfig.playerWindowType = 'vertical'
// 	player2.update(options as any)
// }, 3000)

// player2.on('videoChange', (event) => {
// 	const titleEl = document.getElementById('currentTitle2')
// 	const indexEl = document.getElementById('currentIndex2')
// 	if (titleEl) {
// 		titleEl.textContent = `视频 ID: ${event.currentVideo?.videoId || '未知'}`
// 	}
// 	if (indexEl) {
// 		indexEl.textContent = `索引: ${event.currentIndex}`
// 	}
// })

// 示例 3: Float 悬浮
// const player3 = new VideoListExtend('#playerContainer3', {
// 	videoList: [{ videoId: 'video1' }, { videoId: 'video2' }, { videoId: 'video3' }],
// 	styleType: WidgetStyleType.FLOAT,
// 	styleConfig: {
// 		playerWindowType: 'horizontal',
// 		autoplay: false
// 	},
// 	autoplayNext: true,
// 	limitInContainer: true
// })

// player3.on('videoChange', (event) => {
// 	console.log('Float 视频切换:', event)
// })
