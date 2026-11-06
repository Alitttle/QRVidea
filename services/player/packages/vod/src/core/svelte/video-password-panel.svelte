<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import {
		getPasswordPanelCopy,
		resolveBrowserLanguage,
		resolvePasswordPanelLocale
	} from '@/core/utils/password-panel-i18n'

	export let vodPlayer: VodPlayerCore

	$: isMobile = vodPlayer.renderIsMobile
	$: copy = getPasswordPanelCopy(
		resolvePasswordPanelLocale({
			hint: vodPlayer.playerOptions?.defaultLanguage,
			browserLang: resolveBrowserLanguage()
		})
	)

	let password = ''
	let loading = false
	let errorMessage = ''
	let inputRef: HTMLInputElement | null = null
	let focusScrollTop = 0

	function syncScrollPosition(top = focusScrollTop) {
		document.documentElement.scrollTop = top
		document.body.scrollTop = top
		window.scrollTo(0, top)
	}

	function restoreMobileViewport() {
		const activeElement = document.activeElement
		if (activeElement instanceof HTMLElement) {
			activeElement.blur()
		}
		inputRef?.blur()
		requestAnimationFrame(() => {
			syncScrollPosition()
		})
		window.setTimeout(() => {
			syncScrollPosition()
		}, 120)
	}

	function handleInputFocus() {
		focusScrollTop = window.scrollY || window.pageYOffset || 0
		requestAnimationFrame(() => {
			syncScrollPosition(focusScrollTop)
		})
	}

	function handleInputPointerDown(event: MouseEvent | TouchEvent) {
		event.preventDefault()
		focusScrollTop = window.scrollY || window.pageYOffset || 0
		inputRef?.focus({ preventScroll: true })
	}

	async function handleSubmit() {
		if (loading) {
			return
		}
		errorMessage = ''
		if (!password.trim()) {
			errorMessage = copy.emptyPassword
			return
		}
		loading = true
		restoreMobileViewport()
		try {
			await vodPlayer.verifyVideoPassword(password)
		} catch (error) {
			// 核心层/接口抛的是英文 message（如 Password verification failed），
			// 面板统一收敛为当前语种类文案，避免 es/zh 语境下漏出英文
			void error
			errorMessage = copy.verifyFailed
		} finally {
			restoreMobileViewport()
			loading = false
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			handleSubmit()
		}
	}
</script>

<div
	class="kwplayer-password-panel"
	class:kwplayer-password-panel--mobile={isMobile}
	on:click|stopPropagation
	on:keydown|stopPropagation={handleKeydown}
>
	{#if isMobile}
		<div class="kwplayer-password-panel__backdrop" aria-hidden="true"></div>
		<div class="kwplayer-password-panel__sheet">
			<div class="kwplayer-password-panel__title">{copy.title}</div>
			<input
				bind:this={inputRef}
				class="kwplayer-password-panel__input"
				bind:value={password}
				type="password"
				placeholder={copy.placeholder}
				autocomplete="off"
				spellcheck="false"
				on:focus={handleInputFocus}
				on:touchstart={handleInputPointerDown}
				on:mousedown={handleInputPointerDown}
			/>
			{#if errorMessage}
				<div class="kwplayer-password-panel__error">{errorMessage}</div>
			{/if}
			<button class="kwplayer-password-panel__button" disabled={loading} on:click={handleSubmit}>
				{loading ? copy.verifying : copy.confirm}
			</button>
		</div>
	{:else}
		<div class="kwplayer-password-panel__title">{copy.title}</div>
		<input
			bind:this={inputRef}
			class="kwplayer-password-panel__input"
			bind:value={password}
			type="password"
			placeholder={copy.placeholder}
			autocomplete="off"
			spellcheck="false"
			on:focus={handleInputFocus}
			on:touchstart={handleInputPointerDown}
			on:mousedown={handleInputPointerDown}
		/>
		{#if errorMessage}
			<div class="kwplayer-password-panel__error">{errorMessage}</div>
		{/if}
		<button class="kwplayer-password-panel__button" disabled={loading} on:click={handleSubmit}>
			{loading ? copy.verifying : copy.confirm}
		</button>
	{/if}
</div>

<style global lang="scss">
	.kwplayer-password-panel {
		position: absolute;
		inset: 0;
		z-index: 220;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 20px;
		background: #000;
		padding: 24px;
		padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
		overflow-y: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
	}

	.kwplayer-password-panel__title {
		color: #fff;
		font-size: 16px;
		text-align: center;
	}

	.kwplayer-password-panel__input {
		box-sizing: border-box;
		width: min(320px, 82vw);
		height: 44px;
		border-radius: 8px;
		border: 1px solid #a855f7;
		padding: 0 14px;
		outline: none;
		background: #fff;
		color: #111;
		font-size: 16px;
		-webkit-text-size-adjust: 100%;
	}

	.kwplayer-password-panel__input::placeholder {
		color: #9ca3af;
	}

	.kwplayer-password-panel__input:focus {
		border-color: #8b5cf6;
		box-shadow: 0 0 0 1px #8b5cf6 inset;
	}

	.kwplayer-password-panel__error {
		color: #fca5a5;
		font-size: 12px;
		text-align: center;
	}

	.kwplayer-password-panel .kwplayer-password-panel__button,
	.preview-overlay .kwplayer-password-panel__button,
	.video-list-extend .kwplayer-password-panel__button {
		all: revert;
		min-width: 132px;
		height: 40px;
		border: none;
		border-radius: 999px;
		background: #fff;
		color: #7c3aed;
		cursor: pointer;
		font-size: 14px;
		line-height: 1;
		padding: 0 24px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		appearance: none;
		-webkit-appearance: none;
		font-family: inherit;
	}

	.kwplayer-password-panel__button:disabled {
		opacity: 0.7;
		cursor: not-allowed;
	}

	/* 手机端改为屏幕居中卡片，避免贴底被软键盘完全挡住 */
	.kwplayer-password-panel--mobile {
		justify-content: center;
		align-items: center;
		padding: 24px;
		background: transparent;
		overflow: hidden;
	}

	.kwplayer-password-panel__backdrop {
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 45%);
		animation: kwplayer-password-backdrop-in 0.25s ease;
	}

	.kwplayer-password-panel__sheet {
		position: relative;
		z-index: 1;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 16px;
		width: min(320px, 100%);
		margin: 0 auto;
		padding: 24px;
		border-radius: 16px;
		background: #fff;
		animation: kwplayer-password-sheet-in 0.25s ease;
	}

	.kwplayer-password-panel--mobile .kwplayer-password-panel__title {
		color: #100146;
		font-size: 16px;
		font-weight: 600;
	}

	.kwplayer-password-panel--mobile .kwplayer-password-panel__input {
		width: 100%;
		border-color: #d8c9f5;
	}

	.kwplayer-password-panel--mobile .kwplayer-password-panel__error {
		color: #dc2626;
	}

	.kwplayer-password-panel--mobile .kwplayer-password-panel__button {
		width: 100%;
		height: 44px;
		background: #5c00cb;
		color: #fff;
	}

	@keyframes kwplayer-password-backdrop-in {
		from {
			opacity: 0;
		}

		to {
			opacity: 1;
		}
	}

	@keyframes kwplayer-password-sheet-in {
		from {
			opacity: 0;
			transform: scale(0.96);
		}

		to {
			opacity: 1;
			transform: scale(1);
		}
	}
</style>
