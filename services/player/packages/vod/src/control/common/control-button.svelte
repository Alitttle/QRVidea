<script lang="ts">
  import PlayerIcon from "@/components/icon/player-icon.svelte";
	import { createEventDispatcher } from "svelte"

  export let buttonClass = '';
  /** 按钮图标 */
  export let icon = '';
  /** 是否创建弹层插槽 */
  export let showPopover = false;
  /** 提示 */
  export let buttonTips = '';

  const dispatch = createEventDispatcher<{
    'click-button': void,
  }>();

  let isHovering = false;

  function onMouseMove() {
    isHovering = true;
  }

  function onMouseLeave() {
    isHovering = false;
  }

  let buttonRef: HTMLDivElement;

  export function getElement() {
    return buttonRef;
  }

  $: buttonAttrs = (() => {
    const attrs: Record<string, string> = {};
    if (buttonTips) {
      attrs['data-player-tips'] = buttonTips;
    }
    return attrs;
  })();
</script>

<div
  {...buttonAttrs}
  class="kwplayer-control__button {buttonClass}"
  class:kwplayer-control__button--hover={isHovering}
  on:click={() => dispatch('click-button')}
  on:mousemove={onMouseMove}
  on:mouseleave={onMouseLeave}
  bind:this={buttonRef}
>
  {#if icon}
    <PlayerIcon icon={icon} />
  {/if}

  <slot></slot>

  {#if showPopover}
    <div
      class="kwplayer-control__button__popover"
      on:click|stopPropagation
    >
      <slot name="popover"></slot>
    </div>
  {/if}
</div>

<style global lang="scss">
.kwplayer-control__button {
  position: relative;
}
.kwplayer-control__button__popover {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(#000, 0.8);
  border-radius: 8px;
  overflow: hidden;
  cursor: default;
  display: none;
}
.kwplayer-control__button--hover {
  .kwplayer-control__button__popover {
    display: block;
  }
}

.kwplayer-control__button[data-player-tips] {
	&::after {
		content: attr(data-player-tips);
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		bottom: 100%;
		box-sizing: border-box;
		padding: 12px;
		min-width: 130px;
		border-radius: 8px;
		color: #fff;
		background: rgba($color: #000000, $alpha: 0.8);
		text-align: center;
		display: none;
		pointer-events: none;
	}

	&:hover::after {
		display: block;
	}
}
</style>
