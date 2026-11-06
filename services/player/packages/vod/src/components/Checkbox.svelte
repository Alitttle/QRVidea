<script lang="ts">
	// export let checked = false
	export let disabled = false
	export let group: any = []
	export let value: any = ''

	function onChange(event: Event) {
		const { value, checked } = event.target as HTMLInputElement
		if(checked) {
			group = [...group, value]
		} else {
			group = group.filter((item: any) => item !== value)
		}
	}

	$: checked = group.includes(value)
</script>

<label class="kwplayer-checkbox" class:kwplayer-checkbox--checked={checked}>
	<span class="kwplayer-checkbox__input">
		<input class="kwplayer-checkbox__original" type="checkbox" {disabled} {value} on:change={onChange} />
		<span class="kwplayer-checkbox__inner kplayer__icon kplayer__checked-icon"></span>
	</span>
	<span class="kwplayer-checkbox__label">
		<slot />
	</span>
</label>

<style global lang="scss">
	:root {
		--kw-checkbox-border-radius: 2px;
		--kw-checkbox-border-color: #fff;
		--kw-checkbox-input-width: 16px;
		--kw-checkbox-input-height: 16px;
		--kw-checkbox-text-color: #fff;
	}

	.kwplayer-checkbox__inner {
		position: relative;
		display: inline-block;
		width: var(--kw-checkbox-input-width);
		height: var(--kw-checkbox-input-height);
		border: 1px solid var(--kw-checkbox-border-color);
		border-radius: var(--kw-checkbox-border-radius);
		transition:
			border-color 0.2s,
			background-color 0.2s;

		&::before {
			position: absolute;
			box-sizing: border-box;
			font-size: 16px;
			transition: transform 0.2s;
			transform: scale(0);
			transform-origin: center;
		}
	}

	.kwplayer-checkbox {
		display: flex;
		align-items: center;
		font-size: var(--kw-font-size);
		color: var(--kw-checkbox-text-color);
		cursor: pointer;
		user-select: none;
		padding: 8px 0;
		width: 100%;

		&:last-of-type {
			margin-bottom: 0;
		}

		&.kwplayer-checkbox--checked {
			.kwplayer-checkbox__inner {
				background-color: var(--kw-primary-color);
				border-color: var(--kw-primary-color);

				&::before {
					transform: scale(1);
				}
			}
		}
	}

	.kwplayer-checkbox__input {
		position: relative;
		display: inline-flex;
		outline: none;
	}

	.kwplayer-checkbox__original {
		position: absolute;
		z-index: -1;
		width: 0;
		height: 0;
		margin: 0;
		outline: none;
		opacity: 0;
	}

	.kwplayer-checkbox__label {
		margin-left: 12px;
		font-size: var(--kw-font-size);
	}
</style>
