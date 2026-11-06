<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { InquiryFormPlugin } from '../inquiry-form'
	import TriggerButton from './inquiry-form-trigger-button.svelte'
	import FormPanel from './inquiry-form-panel.svelte'
	import { useInteractiveTrigger } from '@/hooks/use-player/use-player-trigger'
	import { TriggerMethod } from '@/interface'

	export let vodPlayer: VodPlayerCore
	export let plugin: InquiryFormPlugin

	const { formId, isInquiry, isPauseShow, isCompleteShow, isPopShow, popTime } = plugin.store

	const { showLayer, currentTriggerMethod, openLayer, closeLayer } = useInteractiveTrigger({
		vodPlayer,
		isPauseShow,
		isCompleteShow,
		isPopShow,
		popTime,
		triggerIntercept(triggerMethod) {
			if (!$isInquiry) {
				return false
			}

			switch (triggerMethod) {
				case TriggerMethod.Pause:
				case TriggerMethod.Ended:
				case TriggerMethod.Time:
					const computedIds = plugin.getComputedIds()
					if (computedIds.includes($formId)) {
						return false
					}
					break
			}
			return true
		}
	})

	export { openLayer, closeLayer }
</script>

{#if $isInquiry}
	<!-- 触发按钮 -->
	<TriggerButton {vodPlayer} {plugin} on:click-button={() => openLayer(TriggerMethod.Click)} />
{/if}

<!-- 表单面板 -->
<FormPanel {vodPlayer} {plugin} {showLayer} currentTriggerMethod={$currentTriggerMethod} />
