<script lang="ts">
	import { getMaxMin } from "@/common/utils/utils"

  export let trackHoverX: number;

  let wrapRef: HTMLDivElement;
  let contentRef: HTMLDivElement;

  $: renderLeft = (() => {
    if (!wrapRef || !contentRef) {
      return 0;
    }
    const wrapWidth = wrapRef.offsetWidth;
    const contentWidth = contentRef.offsetWidth || 0;

    let left = trackHoverX - (contentWidth / 2);

    const minLeft = 0;
    const maxLeft = wrapWidth - contentWidth;

    left = getMaxMin(left, maxLeft, minLeft);
    return left;
  })();
</script>

<div
  class="kwplayer-slider-bar-follow"
  bind:this={wrapRef}
>
  <div
    class="kwplayer-slider-bar-follow__content"
    style="left: {renderLeft}px"
    bind:this={contentRef}
  ></div>
</div>

<style global lang="scss">
.kwplayer-slider-bar-follow {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  pointer-events: none;
}
.kwplayer-slider-bar-follow__content {
  position: absolute;
  bottom: 0;
  display: none;
}

.kwplayer-slider-bar {
  &.is-dragging,
  &.is-hovering {
    .kwplayer-slider-bar-follow__content {
      display: block;
    }
  }
}
</style>
