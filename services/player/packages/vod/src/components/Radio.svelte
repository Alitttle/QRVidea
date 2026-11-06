<script lang="ts">
	export let value: any = undefined
	export let group: any = undefined

	$: ischecked = value !== undefined && group !== undefined && value === group
</script>

<label class="kwplayer-radio" class:kwplayer-radio--checked={ischecked}>
	<span class="kwplayer-radio__input">
		<input class="kwplayer-radio__original" bind:group type="radio" {value} />
		<span class="kwplayer-radio__inner"></span>
	</span>
	<span class="kwplayer-radio__label">
		<slot />
	</span>
</label>

<style global lang="scss">
	:root {
		--kw-radio-border-color: #fff;
		--kw-radio-input-width: 16px;
		--kw-radio-input-height: 16px;
		--kw-radio-text-color: #fff;
	}

	.kwplayer-radio__inner {
		position: relative;
		box-sizing: border-box;
		display: inline-block;
		width: var(--kw-radio-input-width);
		height: var(--kw-radio-input-height);
		cursor: pointer;
		border: 1px solid var(--kw-radio-border-color);
		border-radius: 50%;
		transition: border-color 0.2s;

		&::after {
			position: absolute;
			top: 50%;
			left: 50%;
			display: block;
			width: 10px;
			height: 10px;
			content: '';
			background-color: #fff;
			border-radius: 50%;
			transition:
				transform 0.2s,
				background-color 0.2s;
			transform: translate(-50%, -50%) scale(0);
		}
	}

	.kwplayer-radio {
		width: 100%;
		display: flex;
		align-items: center;
		font-size: var(--kw-font-size);
		color: var(--kw-radio-text-color);
		cursor: pointer;
		user-select: none;
		padding: 8px 0;
		-webkit-tap-highlight-color: transparent;

		&.kwplayer-radio--checked {
			.kwplayer-radio__inner {
				border-color: var(--kw-primary-color);

				&::after {
					background-color: var(--kw-primary-color);
					transform: translate(-50%, -50%) scale(1);
				}
			}
		}
	}

	.kwplayer-radio__input {
		position: relative;
		display: inline-flex;
		outline: none;
	}

	.kwplayer-radio__original {
		position: absolute;
		z-index: -1;
		width: 0;
		height: 0;
		margin: 0;
		outline: none;
		opacity: 0;
	}

	.kwplayer-radio__label {
		margin-left: 12px;
		font-size: var(--kw-font-size);
		flex: 1;
		overflow: hidden;
		word-break: break-word;
	}
</style>
