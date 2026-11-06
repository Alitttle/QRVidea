<template>
  <div>
    <!-- 渲染所有盒子 -->
    <template v-if="renderedChannelBoxList.length > 0">
      <div
        v-for="boxItem in renderedChannelBoxList"
        :key="boxItem.channelBoxId"
        class="c-channel-box"
      >
        <!-- Hero Box -->
        <hero-box
          v-if="boxItem.type === ChannelBoxType.HeroBox"
          :channel-box="boxItem"
          :prioritize-background-image="
            shouldPrioritizeBackgroundImage(boxItem)
          "
        />

        <!-- Magic Box -->
        <magic-box
          v-else-if="boxItem.type === ChannelBoxType.MagicBox"
          :channel-box="boxItem"
          :prioritize-background-image="
            shouldPrioritizeBackgroundImage(boxItem)
          "
        />

        <!-- Category Box -->
        <category-box
          v-else-if="boxItem.type === ChannelBoxType.CategoryBox"
          :channel-box="boxItem"
        />

        <!-- Origin Box -->
        <origin-box
          v-else-if="boxItem.type === ChannelBoxType.OriginBox && parentBox"
          :channel-box="parentBox"
        />
      </div>
    </template>
    <!-- 加载更多哨兵：进入视口时触发 -->
    <div
      ref="targetRef"
      class="c-channel-box__sentinel"
      style="height: 0"
    ></div>
  </div>
</template>

<script setup lang="ts">
import loadMore from "./load-more-box";
import HeroBox from "~/components/channel/channel-box/hero-box.vue";
import MagicBox from "~/components/channel/channel-box/magic-box.vue";
import CategoryBox from "~/components/channel/channel-box/category-box.vue";
import OriginBox from "~/components/channel/channel-box/origin-box.vue";
import { ChannelBoxType } from "~/interface/box-type";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import type { ListResponse } from "~/hooks/use-pagination/use-offset-list";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const props = defineProps({
  channelBoxList: PropUtils.array<ChannelBoxInfo>().isRequired,
  parentBox: PropUtils.object<ChannelBoxInfo>().def(undefined),
  needLoadMore: PropUtils.bool.def(true),
  renderStartIndex: PropUtils.number.def(0),
  hasHeroBoxInPage: PropUtils.bool.def(undefined),
});

// 内部可变列表，支持懒加载追加
const channelBoxList = ref<ChannelBoxInfo[]>([...(props.channelBoxList || [])]);

const pageSize = 8;

const { getProjectEnv } = useProjectEnv();
const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

const renderedChannelBoxList = computed(() =>
  channelBoxList.value.slice(props.renderStartIndex),
);

const firstRenderedBoxId = computed(
  () => renderedChannelBoxList.value[0]?.channelBoxId || "",
);

const hasHeroBox = computed(
  () =>
    props.hasHeroBoxInPage ??
    channelBoxList.value.some((item) => item.type === ChannelBoxType.HeroBox),
);

const { targetRef } = loadMore<ChannelBoxInfo>({
  defaultNoMore: (props.channelBoxList?.length || 0) < pageSize,
  list: channelBoxList,
  pageSize,
  needLoadMore: props.needLoadMore,
  customNext: async ({ size, offset }) => {
    const { data } = await getKingswayApi().get<any>(
      "/brand-channel/get-more-channel-category",
      {
        params: {
          brandChannelId: brandChannel.value?.brandChannelId,
          parentChannelBoxId: props.parentBox?.channelBoxId,
          size,
          offset: Math.max(0, hasHeroBox.value ? offset - 1 : offset),
        },
      },
    );
    // 兼容不同数据结构，统一成 ListResponse<T>
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.list)
        ? data.list
        : Array.isArray(data?.children)
          ? data.children
          : [];
    return { list } as ListResponse<ChannelBoxInfo>;
  },
});

function shouldPrioritizeBackgroundImage(boxItem: ChannelBoxInfo) {
  return boxItem.channelBoxId === firstRenderedBoxId.value;
}
</script>
