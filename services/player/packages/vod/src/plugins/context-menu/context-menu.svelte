<script lang="ts">
	import { onDestroy, onMount } from 'svelte'
	import { get } from 'svelte/store'
	import { isMobile } from '@packages/utils/js'
	import type VodPlayerCore from '@/core/vod-player-core'

	export let vodPlayer: VodPlayerCore

	const DEFAULT_URL = 'https://cn.kingswayvideo.com/'
	const DEFAULT_BRAND = 'Powered by KingswayVideo'
	const loopStore = vodPlayer.player!.core.store.loop
	const pipStore = vodPlayer.player!.core.store.isPictureInPicture

	let open = false
	let x = 0
	let y = 0
	let menuEl: HTMLDivElement | undefined

	function isChinese() {
		const lang = (document.documentElement.lang || navigator.language || '').toLowerCase()
		return lang.startsWith('zh')
	}

	function copy() {
		if (isChinese()) {
			return {
				loop: '循环',
				pip: '画中画'
			}
		}
		return {
			loop: 'Loop',
			pip: 'Picture-in-Picture'
		}
	}

	function safeUrl(value?: string) {
		const raw = value?.trim()
		if (!raw) {
			return ''
		}
		try {
			const parsed = new URL(raw)
			if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
				return parsed.href
			}
		} catch {
			return ''
		}
		return ''
	}

	function brand() {
		const menu = vodPlayer.remoteConfig?.player?.contextMenu
		return {
			text: menu?.text?.trim() || DEFAULT_BRAND,
			url: safeUrl(menu?.url) || DEFAULT_URL
		}
	}

	function pipEnabled() {
		return typeof document !== 'undefined' && !!document.pictureInPictureEnabled
	}

	function clamp() {
		if (!menuEl) {
			return
		}
		const rect = menuEl.getBoundingClientRect()
		x = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))
		y = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))
	}

	function hitPlayer(target: EventTarget | null) {
		if (!(target instanceof Node)) {
			return false
		}
		const playerRoot = vodPlayer.getRootElement()
		const wrap = vodPlayer.rootWrap
		if (playerRoot?.contains(target) || wrap?.contains(target)) {
			return true
		}
		// 竖屏弹层会把 .kplayer 挪到 body，根节点查询可能对不上
		const el = target instanceof Element ? target : target.parentElement
		const box = el?.closest('.kplayer, .kplayer-popover-bg')
		const video = vodPlayer.player?.core.getVideoElement()
		return Boolean(box && video && box.contains(video))
	}

	function onContextMenu(event: MouseEvent) {
		// 窄容器或竖屏会把布局判成 mobile，PC 右键仍要出播放器菜单
		if (isMobile || !hitPlayer(event.target)) {
			close()
			return
		}
		event.preventDefault()
		open = true
		x = event.clientX
		y = event.clientY
		queueMicrotask(clamp)
	}

	function close() {
		open = false
	}

	function onDocPointer(event: MouseEvent) {
		if (!open || (menuEl && menuEl.contains(event.target as Node))) {
			return
		}
		close()
	}

	function onKey(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			close()
		}
	}

	function toggleLoop() {
		const player = vodPlayer.player
		if (!player) {
			return
		}
		player.loop = !player.loop
		close()
	}

	function togglePip() {
		const player = vodPlayer.player
		if (!player) {
			return
		}
		if (get(player.core.store.isPictureInPicture)) {
			player.exitPictureInPicture()
		} else {
			player.requestPictureInPicture()
		}
		close()
	}

	function openBrand() {
		window.open(brand().url, '_blank', 'noopener,noreferrer')
		close()
	}

	onMount(() => {
		document.addEventListener('contextmenu', onContextMenu, true)
		document.addEventListener('mousedown', onDocPointer)
		document.addEventListener('scroll', close, true)
		document.addEventListener('keydown', onKey)
	})

	onDestroy(() => {
		document.removeEventListener('contextmenu', onContextMenu, true)
		document.removeEventListener('mousedown', onDocPointer)
		document.removeEventListener('scroll', close, true)
		document.removeEventListener('keydown', onKey)
	})
</script>

{#if open}
	<div
		class="kwplayer-context-menu"
		style="left: {x}px; top: {y}px;"
		bind:this={menuEl}
		on:contextmenu|preventDefault|stopPropagation
		on:mousedown|stopPropagation
	>
		<button
			type="button"
			class="kwplayer-context-menu__item"
			class:is-on={$loopStore}
			on:click={toggleLoop}
		>
			<svg class="kwplayer-context-menu__icon" viewBox="0 0 24 24" aria-hidden="true">
				<path d="M17 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
				<path d="M3 11V9a4 4 0 0 1 4-4h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
				<path d="M7 22l-4-4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
				<path d="M21 13v2a4 4 0 0 1-4 4H3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
			</svg>
			<span>{copy().loop}</span>
		</button>
		{#if pipEnabled()}
			<button
				type="button"
				class="kwplayer-context-menu__item"
				class:is-on={$pipStore}
				on:click={togglePip}
			>
				<svg class="kwplayer-context-menu__icon" viewBox="0 0 24 24" aria-hidden="true">
					<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" />
					<rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor" />
				</svg>
				<span>{copy().pip}</span>
			</button>
		{/if}
		<button type="button" class="kwplayer-context-menu__item" on:click={openBrand}>
			<svg class="kwplayer-context-menu__icon" viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M10 13a5 5 0 0 0 7.07.07l2.12-2.12a5 5 0 0 0-7.07-7.07L10.5 5.5"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
				/>
				<path
					d="M14 11a5 5 0 0 0-7.07-.07L4.8 13.05a5 5 0 0 0 7.07 7.07l1.62-1.62"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
				/>
			</svg>
			<span>{brand().text}</span>
		</button>
	</div>
{/if}

<style>
	.kwplayer-context-menu {
		position: fixed;
		z-index: 2147483000;
		min-width: 240px;
		max-width: 360px;
		padding: 8px 0;
		background: rgb(0 0 0 / 78%);
		backdrop-filter: blur(12px);
		border-radius: 12px;
		box-shadow: 0 8px 28px rgb(0 0 0 / 45%);
		color: #fff;
		font-size: 14px;
		line-height: 1.4;
		user-select: none;
	}

	.kwplayer-context-menu__item {
		display: flex;
		align-items: center;
		gap: 16px;
		width: 100%;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.kwplayer-context-menu__item:hover {
		background: rgb(255 255 255 / 12%);
	}

	.kwplayer-context-menu__item.is-on {
		color: #fff;
	}

	.kwplayer-context-menu__icon {
		width: 20px;
		height: 20px;
		flex: none;
	}
</style>
