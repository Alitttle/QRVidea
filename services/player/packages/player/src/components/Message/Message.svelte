<script lang="ts">
	import { createEventDispatcher } from 'svelte'
	import { fly, fade } from 'svelte/transition'

	// export
	/** 关闭方法 */
	export const close = () => {
		timer && clearTimeout(timer)
		visible = false
	}

	// ---props
	export let key: string = ''
	export let content: string = ''
	export let duration: number = 3 // 自动关闭的延时
	export let className: string = ''
	/** 关闭回调 */
	export let closeCb: (key: string) => void = () => {}

	const dispatch = createEventDispatcher()

	function onClose() {
		closeCb && closeCb(key)
		dispatch('close')
	}

	let visible = true
	let timer: NodeJS.Timeout

	$: {
		timer && clearTimeout(timer)
		if (duration) {
			timer = setTimeout(() => {
				visible = false
			}, duration * 1000)
		}
	}
</script>

{#if visible}
	<div
		class="kplayer-message-notice-wrap"
		in:fade="{{duration: 200}}"
		out:fade="{{duration: 200}}"
		on:outroend={onClose}
	>
		<div class="kplayer-message-notice {className}">
			<div class="kplayer-message-notice-content">
				{content}
			</div>
		</div>
	</div>
{/if}

<style lang="scss">
	.kplayer-message-notice-wrap {
		padding: 8px;
	}

	.kplayer-message-notice {
		position: relative;
		display: inline-block;
		padding: 12px 32px;
		font-size: 16px;
		color: #fff;
		background-color: rgb(0 0 0 / 80%);
		border-radius: 8px;
	}
</style>
