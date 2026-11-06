<script lang="ts">
	import { getEventPosition, numberToFixed, objectToStyle } from "@/common/utils/utils"
	import { isMobile } from "@packages/utils/js"
	import { createEventDispatcher } from "svelte";
  import SliderBarFollow from "./slider-bar-follow.svelte";

  /** 滑块绑定值 */
  export let value = 0;
  /** 最小值 */
  export let min = 0;
  /** 最大值 */
  export let max = 100;
  /** 外层轨道颜色 */
  export let wrapSliderTrackColor = 'rgba(255, 255, 255, .2)';
  /** 内层轨道颜色 */
  export let innerSliderTrackColor = '#fff';
  /** 滑块方向 */
  export let direction: 'horizontal' | 'vertical' = 'horizontal';
  /** 热区尺寸 */
  export let hotAreaSize = 10;
  /** 滑块轨道粗细 */
  export let sliderTrackSize = 4;
  /** 滑块圆点大小 */
  export let sliderDotSize = 10;
  /** 滑块圆点交互 */
  export let sliderDotInteractive = false;
  /** hover 中的值 */
  export let trackHoverValue = 0;

  const diapatch = createEventDispatcher<{
    'drag-change': number,
    'drag-end': number,
  }>();

  /** 当前显示的值 */
  let currentValue = 0;
  let trackHoverX = 0;

  /** 是否拖拽中 */
  let isDragging = false;
  /** 是否 hover 中 */
  let isHovering = false;

  let containerRef: HTMLDivElement;

  $: {
    if (!isDragging) {
      currentValue = value;
    }
  };

  /** 容器样式 */
  $: containerStyle = (() => {
    const styles: Record<string, string> = {};

    switch (direction) {
      case 'horizontal':
        styles.height = `${hotAreaSize}px`;
        break;
      case 'vertical':
        styles.width = `${hotAreaSize}px`;
        break;
    }

    return styles;
  })();

  /** 外层轨道样式 */
  $: wrapTrackStyle = (() => {
    const styles: Record<string, string> = {
      background: wrapSliderTrackColor,
      'border-radius': `${sliderTrackSize}px`,
    };

    switch (direction) {
      case 'horizontal':
        styles.height = `${sliderTrackSize}px`;
        break;
      case 'vertical':
        styles.width = `${sliderTrackSize}px`;
        break;
    }

    return styles;
  })();

  /** 内部轨道的长度百分比 */
  $: innerTrackLengthPercent = (() => {
    const percentNum = (100 * (currentValue - min)) / (max - min);
    return `${percentNum > 100 ? 100 : percentNum}%`;
  })();

  /** 内部轨道样式 */
  $: innerTrackStyle = (() => {
    const styles: Record<string, string> = {
      background: innerSliderTrackColor,
      'border-radius': `${sliderTrackSize}px`,
    };

    switch (direction) {
      case 'horizontal':
        styles.width = innerTrackLengthPercent;
        break;
      case 'vertical':
        styles.height = innerTrackLengthPercent;
        break;
    }

    return styles;
  })();

  function onMouseDown(event: MouseEvent | TouchEvent) {
    const eventPosition = getEventPosition(event);
    let clientNumber = eventPosition.clientX;
    if (direction === 'vertical') {
      clientNumber = eventPosition.clientY;
    }
    computedValue(clientNumber);

    isDragging = true;
    listenWindowEvent();
  }

  function onMouseMove(event: MouseEvent | TouchEvent) {
    const eventPosition = getEventPosition(event);
    let clientNumber = eventPosition.clientX;
    if (direction === 'vertical') {
      clientNumber = eventPosition.clientY;
    }

    computedValue(clientNumber);
    onTrackMouseMove(event);
  }

  function onMouseUp() {
    isDragging = false;
    removeListenWindowEvent();
    diapatch('drag-end', currentValue);

    if (isMobile) {
      isHovering = false;
    }
  }

  function onTrackMouseMove(event: MouseEvent | TouchEvent): void {
    const bound = containerRef.getBoundingClientRect();
    const eventPosition = getEventPosition(event);
    const hoverX = eventPosition.clientX - bound.left;
    trackHoverX = hoverX >= 0 ? hoverX : 0;
    const hoverValue = computedValue(eventPosition.clientX, false);
    if (typeof hoverValue !== 'undefined' && hoverValue >= 0) {
      trackHoverValue = hoverValue;
    }
    isHovering = true;
  }

  function listenWindowEvent(): void {
    removeListenWindowEvent();
    if (isMobile) {
      window.addEventListener('touchmove', onMouseMove, true);
      window.addEventListener('touchend', onMouseUp, true);
      window.addEventListener('touchcancel', onMouseUp, true);
    } else {
      window.addEventListener('mousemove', onMouseMove, true);
      window.addEventListener('mouseup', onMouseUp, true);
    }
  }

  function removeListenWindowEvent(): void {
    if (isMobile) {
      window.removeEventListener('touchmove', onMouseMove, true);
      window.removeEventListener('touchend', onMouseUp, true);
      window.removeEventListener('touchcancel', onMouseUp, true);
    } else {
      window.removeEventListener('mousemove', onMouseMove, true);
      window.removeEventListener('mouseup', onMouseUp, true);
    }
  }

  /**
   * 计算绑定值
   * @param clientNumber 触点坐标
   */
  function computedValue(clientNumber: number, setValue = true): number | undefined {
    const bound = containerRef.getBoundingClientRect();
    const totalLength = direction === 'vertical' ? bound.height : bound.width;
    const startPoint = direction === 'vertical' ? bound.bottom : bound.left;

    let pointLength = clientNumber - startPoint;
    if (direction === 'vertical' && pointLength > 0) {
      return;
    }
    if (direction === 'horizontal' && pointLength < 0) {
      pointLength = 0;
    }
    pointLength = Math.abs(pointLength);

    let percent = pointLength / totalLength;
    if (percent > 1) {
      percent = 1;
    } else if (percent < 0) {
      percent = 0;
    }
    const newValue = numberToFixed(min + (max - min) * percent);

    if (setValue && newValue !== currentValue) {
      currentValue = newValue;
      value = currentValue;
      diapatch('drag-change', value);
    }

    return newValue;
  }
</script>

<div
  class="kwplayer-slider-bar"
  class:kwplayer-slider-bar--horizontal={direction === 'horizontal'}
  class:kwplayer-slider-bar--vertical={direction === 'vertical'}
  class:kwplayer-slider-bar--dot-interactive={sliderDotInteractive}
  class:kwplayer-slider-bar--mobile={isMobile}
  class:is-dragging={isDragging}
  class:is-hovering={isHovering}
  style={objectToStyle(containerStyle)}
  bind:this={containerRef}
  on:mousedown={onMouseDown}
  on:mouseup={onMouseUp}
  on:mousemove={onTrackMouseMove}
  on:mouseout={() => isHovering = false}
  on:touchstart={onMouseDown}
  on:touchcancel={onMouseUp}
  on:touchend={onMouseUp}
>
  <div
    class="kwplayer-slider-bar__wrap-track"
    style={objectToStyle(wrapTrackStyle)}
  >
    <div
      class="kwplayer-slider-bar__inner-track"
      style={objectToStyle(innerTrackStyle)}
    >
      <div
        class="kwplayer-slider-bar__dot"
        style="width: {sliderDotSize}px;height: {sliderDotSize}px"
      ></div>
    </div>
  </div>

  {#if direction === 'horizontal'}
    <SliderBarFollow trackHoverX={trackHoverX} />
  {/if}
</div>

<style global lang="scss">
.kwplayer-slider-bar {
  position: relative;
  cursor: pointer;

  &.kwplayer-slider-bar--mobile {
    cursor: default;
  }
}

.kwplayer-slider-bar__wrap-track {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.kwplayer-slider-bar__inner-track {
  position: absolute;
}

.kwplayer-slider-bar__dot {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  justify-content: center;
  align-items: center;
  &::after {
    content: '';
    width: 100%;
    height: 100%;
    background: #fff;
    border-radius: 50%;
    transition: 0.3s;
  }
}

.kwplayer-slider-bar--dot-interactive {
  .kwplayer-slider-bar__dot::after {
    width: 0;
    height: 0;
  }

  &:hover,
  &.is-dragging,
  &.is-hovering {
    .kwplayer-slider-bar__dot::after {
      width: 100%;
      height: 100%;
    }
  }
}

.kwplayer-slider-bar--horizontal {
  .kwplayer-slider-bar__wrap-track {
    width: 100%;
  }
  .kwplayer-slider-bar__inner-track {
    height: 100%;
    left: 0;
  }
  .kwplayer-slider-bar__dot {
    top: 50%;
    left: 100%;
  }
}

.kwplayer-slider-bar--vertical {
  height: 100%;
  .kwplayer-slider-bar__wrap-track {
    height: 100%;
  }
  .kwplayer-slider-bar__inner-track {
    width: 100%;
    bottom: 0;
  }
  .kwplayer-slider-bar__dot {
    top: 0;
    left: 50%;
    transform: translate(-50%, -50%);
  }
}
</style>
