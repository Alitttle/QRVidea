import VodPlayer from '../index'

const vids = {
	// 横屏流
	// vid: '6079e82066',
	// vid: '6079e82066',
	// vid: '163378c095',
	// vid: 'f645e32069',
	// vid: 'e343f1107e',
	// 横屏流 + 字幕
	// vid: '9d0c82f069',
	// vid: 'b383461075',
	// vid: '17d6d17093',

	// 竖屏流
	// vid: 'e8e1938069',
	// 竖屏流 + 字幕
	// vid: 'b0ca1b4069',

	// vid: '2778e2c0a1',
	// vid: '6fb4cb20a1',
	// vid: '67682180a1'
	vid: '7fc7ec90ad'
	// vid: '3f2bc3d01b'
}

function createPlayer() {
	return new VodPlayer('.box1', {
		// 4k
		...vids,
		debug: true,
		width: '100%',
		height: '100%',
		videoInfo: {
			showTitle: false,
			showDescription: false
			// showBrandLogo: false,
			// showCta: false,
			// showMore: true,
			// moreBtnPosition: 'after-description'
		},
		// popoverPlay: false
		// clickMoreCallback: () => {
		// 	console.log('clickMoreCallback')
		// }
		// muted: false,
		// loop: true,
		// // popoverPlay: true,
		// // controlBarElem: ['progress'],
		// controlBarVisibility: 'always',
		// // controlBarTransition: 'move',
		// // email: {
		// //   isOpenEmail: true,
		// //   email: '852711368@qq.com'
		// // },
		// videoInfo: {
		// 	showTitle: true,
		// 	showDescription: false,
		// 	forceMore: true,
		// 	showBrandLogo: true,
		// 	showCta: true,
		// 	showMore: true,
		// 	moreBtnPosition: 'after-title'
		// },
		// // telephone: {
		// //   isOpenPhone: true,
		// //   phone: '18026348893'
		// // },
		// subtitle: {
		// 	subtitleOpened: true
		// },
		// defaultLanguage: 'English',
		// seoPageLanguage: 'English',
		// // switchLanguageIntercept: (language) => {
		// //   console.log('switchLanguageIntercept', language);
		// //   return false;
		// // },
		// // popoverPlay: true,
		// // isEmbed: true,
		// // isSeoPage: true,
		// // fixedRatio: '16 / 9',
		// // showPlayIcon: true,
		// needFullscreenButton: false,
		// needSwitchLanguageButton: false,
		defaultLanguage: 'Chinese'
	})
}

;(window as any).vodPlayer = createPlayer()

const hot = (import.meta as ImportMeta & { hot?: { dispose: (fn: () => void) => void } }).hot
if (hot) {
	hot.dispose(() => {
		;(window as any).vodPlayer?.destroy?.()
	})
}
