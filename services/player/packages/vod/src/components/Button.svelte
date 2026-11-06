<script lang="ts">
	import { createEventDispatcher, onMount } from "svelte";
	import { objectToStyle } from "@/common/utils/utils";

	export let disabled = false
	export let block = false
	export let loading = false;
	export let style: Record<string, string> | string = ''
	export let type: 'primary' | 'text' = 'primary';

	const emit = createEventDispatcher<{
		mounted: HTMLDivElement
	}>();

	let buttonRef: HTMLDivElement;

	onMount(() => {
		emit('mounted', buttonRef);
	});
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<div
	class="kwplayer-button kwplayer-button-{type} {$$props.class ? $$props.class : ''} {disabled ? 'kwplayer-button--disabled' : ''}"
	class:kwplayer-button-block={block}
	style={objectToStyle(style)}
	bind:this={buttonRef}
	on:click
>
	{#if loading}
		<div class="kwplayer-button__loading"></div>
	{/if}
	<span>
		<slot />
	</span>
</div>

<style global lang="scss">
	:root {
		--kw-button-height: 40px;
		--kw-button-border-radius: 20px;
		--kw-button-color-text: #fff;
		--kw-button-font-weight: 50px;
		--kw-button-font-size: 14px;
	}

	.kwplayer-button {
		position: relative;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: var(--kw-button-height);
		padding: 0 16px;
		font-size: var(--kw-button-font-size);
		font-weight: var(--kw-button-font-weight);
		line-height: var(--kw-button-height);
		color: var(--kw-button-color-text);
		cursor: pointer;
		background: transparent;
		border: 1px solid transparent;
		border-radius: var(--kw-button-border-radius);
		text-align: center;

		&.kwplayer-button--disabled {
			cursor: not-allowed;
			opacity: 0.6;
		}
	}

	.kwplayer-button-primary {
		background: var(--kw-primary-color);
	}

	.kwplayer-button-block {
		width: 100%;
	}

	.kwplayer-button__loading {
		position: relative;

		&::after {
			display: block;
			position: absolute;
			top: 0;
			right: 2px;
			transform: translateY(-50%);
			width: 24px;
			height: 24px;
			margin: 0 auto;
			content: '';
			background-image: url(../common/images/loading.png);
			background-position: center;
			background-size: cover;
			animation: button-loading-spin 1s ease infinite;
		}
	}

	@keyframes button-loading-spin {
		0% {
			transform: translateY(-50%) rotate(0);
		}
		100% {
			transform: translateY(-50%) rotate(360deg);
		}
	}
</style>
