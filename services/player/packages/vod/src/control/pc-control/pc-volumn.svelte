<script lang="ts">
	import type VodPlayerCore from "@/core/vod-player-core"
  import ControlButton from "../common/control-button.svelte";
  import SliderBar from "@/components/slider-bar/slider-bar.svelte";

  export let vodPlayer: VodPlayerCore;

  const { muted, volume } = vodPlayer.player!.store;

  function onClickButton() {
    let needAddVolume = false;
    if ($muted && $volume <= 0.01) {
      needAddVolume = true;
    }
    vodPlayer.player!.toggleMutedCommand();

    if (needAddVolume) {
      vodPlayer.player!.volume = 0.5;
    }
  }

  function onDragChange(event: CustomEvent<number>) {
    vodPlayer.player!.volume = event.detail;
  }

  $: currentVolume = $muted ? 0 : $volume;
</script>

<ControlButton
  buttonClass="kwplayer-volumn"
  icon={$muted ? 'muted' : 'volume'}
  showPopover={true}
  on:click-button={onClickButton}
>
  <div class="kwplayer-volumn-popover" slot="popover">
    <div class="kwplayer-volumn-popover__number">{Math.floor(currentVolume * 100)}</div>
    <div class="kwplayer-volumn-popover__slider">
      <SliderBar
        max={1}
        hotAreaSize={40}
        direction="vertical"
        value={currentVolume}
        innerSliderTrackColor="#3f76fc"
        on:drag-change={onDragChange}
      />
    </div>
  </div>
</ControlButton>

<style global lang="scss">
.kwplayer-volumn {
  order: 200;
}
.kwplayer-volumn-popover {
  width: 40px;
  height: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  padding: 8px 0 16px;
}
.kwplayer-volumn-popover__number {
  font-size: 12px;
  margin-bottom: 10px;
  user-select: none;
}
.kwplayer-volumn-popover__slider {
  flex: 1;
}
</style>
