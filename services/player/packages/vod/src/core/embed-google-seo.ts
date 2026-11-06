/**
 * Embed 场景：在多个播放器懒加载前批量注入 Google VideoObject JSON-LD，
 * 与 resolve-detail 内 applyGoogleSEO 行为一致，并避免与懒加载后的重复注入。
 */

const preInjectedEmbedVideoIds = new Set<string>()

export function isPreInjectedEmbedGoogleSeo(videoId: string): boolean {
	return preInjectedEmbedVideoIds.has(videoId)
}

/** 移除页面中已存在、且内容引用该 videoId 的 VideoObject ld+json（与播放器内逻辑一致） */
export function removeEmbedVideoObjectScripts(videoId: string) {
	const scriptElems = document.querySelectorAll("script[type='application/ld+json']")
	for (let i = 0; i < scriptElems.length; i++) {
		const elem = scriptElems[i] as HTMLScriptElement
		const jsonText = elem.innerText
		try {
			const json = JSON.parse(jsonText)
			if (json['@type'] === 'VideoObject' && jsonText.indexOf(videoId) !== -1) {
				elem.remove()
			}
		} catch (e) {
			console.error(e)
		}
	}
}

export function appendGoogleVideoObjectScript(googleSEOVideoObject: object) {
	const scriptElem = document.createElement('script')
	scriptElem.type = 'application/ld+json'
	scriptElem.innerText = JSON.stringify(googleSEOVideoObject)
	document.head.append(scriptElem)
}

export type EmbedGoogleSeoEntry = {
	sourceVideoId: string
	googleSEOVideoObject: object
}

/**
 * 在懒加载/多实例页面上，先于播放器拉数前写入 SEO。
 * 已注入的 videoId 会在对应播放器完成初始化时跳过 applyGoogleSEO。
 */
export function injectEmbedGoogleSEO(entries: EmbedGoogleSeoEntry[]) {
	for (const { sourceVideoId, googleSEOVideoObject } of entries) {
		if (!sourceVideoId || !googleSEOVideoObject) {
			continue
		}
		removeEmbedVideoObjectScripts(sourceVideoId)
		appendGoogleVideoObjectScript(googleSEOVideoObject)
		preInjectedEmbedVideoIds.add(sourceVideoId)
	}
}
