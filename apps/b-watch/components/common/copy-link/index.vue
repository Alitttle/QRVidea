<!-- @file 复制链接 -->
<template>
  <component
    :is="useLinkTag ? 'a' : 'div'"
    class="c-copy-link"
    :href="link"
    target="_blank"
    :title="link"
  >
    <span class="c-copy-link__text">{{ decodeURIComponent(link) }}</span>
    <div class="c-copy-link__btns">
      <div @click.stop.prevent="onClickCopy">
        <kv-icon-copy />
      </div>
    </div>
  </component>
</template>

<script setup lang="ts">
import { useCopy } from "./use-copy-link";
import { KvIconCopy } from "~/components/component-icons/map";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  /**
   * 链接
   */
  link: PropUtils.string,
  /**
   * 是否使用链接标签
   */
  useLinkTag: PropUtils.bool.def(true),
});

const { copyText } = useCopy();

function onClickCopy() {
  copyText(props.link);
}
</script>

<style lang="scss">
.c-copy-link {
  position: relative;
  display: block;
  padding: 0 46px 0 16px;
  height: 40px;
  line-height: 40px;
  border-radius: 8px;
  background: rgb(16 1 70 / 2%);
  color: #100146;
  word-break: break-all;
  text-decoration: none;
  font-size: 14px;

  & + & {
    margin-top: 24px;
  }
}

.c-copy-link__text {
  display: block;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}

.c-copy-link__btns {
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  display: flex;
  gap: 12px;
  align-items: center;

  span {
    display: flex;
    font-size: 20px;
    cursor: pointer;
  }
}
</style>
