<script lang="ts">
	import { createEventDispatcher } from 'svelte'
	import { fly } from 'svelte/transition'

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
		class="kplayer-toast-notice-wrap"
		in:fly={{ y: '-10%', opacity: 0, duration: 200 }}
		out:fly={{ y: '-10%', opacity: 0, duration: 200 }}
		on:outroend={onClose}
	>
		<div class="kplayer-toast-notice {className}">
			<div class="kplayer-toast-notice-content">
				{content}
			</div>
		</div>
	</div>
{/if}

<style lang="scss">
	.kplayer-toast-notice-wrap {
		box-sizing: border-box;
		width: 100%;
		padding: 8px;
	}

	.kplayer-toast-notice {
		position: relative;
		display: inline-block;
		padding: 12px 24px;
		font-size: 16px;
		color: #fff;
		background-color: rgb(0 0 0 / 80%);
		border-radius: 8px;
	}
</style>
