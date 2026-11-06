<template>
  <!-- 首页 -->
  <url-nuxt-link
    v-if="item.urlType === ChannelNavigationUrlType.CustomUrl && !item.url"
    class="c-navigation-link"
    :to="{
      name: RouterName.HomePage,
    }"
    target="_blank"
  >
    {{ item.name }}
  </url-nuxt-link>

  <!-- 普通链接 -->
  <a
    v-if="item.urlType === ChannelNavigationUrlType.CustomUrl && item.url"
    class="c-navigation-link"
    :href="item.url"
    target="_blank"
  >
    {{ item.name }}
  </a>

  <!-- 分类页 -->
  <url-nuxt-link
    v-if="item.urlType === ChannelNavigationUrlType.CategoryName && item.channelBox?.url && item.channelBox.active"
    class="c-navigation-link"
    target="_blank"
    :to="{
      name: RouterName.CategoryPage,
      params: {
        categoryId: item.channelBox.url,
      },
    }"
  >
    {{ item.name }}
  </url-nuxt-link>
</template>

<script setup lang="ts">
import { RouterName } from '~/router/router-name';
import { ChannelNavigationUrlType, type ChannelNavigationData } from '~/interface/navigation';
import { PropUtils } from '~/utils/vue-utils/props-utils';

defineProps({
  item: PropUtils.object<ChannelNavigationData>().isRequired,
});
</script>
