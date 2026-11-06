<template>
  <plv-popper
    trigger="hover"
    placement="right"
    :hover-open-delay="400"
    popper-padding="6px"
    popper-class-name="g-example-popper__wrap"
  >
    <plv-button slot="reference" class="g-example-popper" link-btn :size="size">
      {{ text || $t('010e0573f7c0a8cd') }}
    </plv-button>
    <div :class="['g-example-popper__content', customContentClass]">
      <img :style="{ width: imgWidth }" :src="url" />
    </div>
  </plv-popper>
</template>

<script>
import {
  Popper as PlvPopper,
  Button as PlvButton
} from '@polyv/polyv-ui/lib-admin';

export default {
  name: 'ExamplePopper',
  components: {
    PlvPopper,
    PlvButton
  },
  props: {
    url: {
      type: String,
      default: ''
    },
    imgWidth: {
      type: String,
      default: '186px'
    },
    text: {
      type: String,
      default: ''
    },
    size: {
      type: String,
      default: 'default'
    },
    customContentClass: {
      type: String,
      default: ''
    },
    showTitle: {
      type: Boolean,
      default: true
    }
  }
};
</script>

<style lang="scss">
.g-example-popper {
  white-space: nowrap;
}

.g-example-popper__wrap {
  border-radius: 16px;
}

.g-example-popper__content {
  img {
    width: 186px;
    border-radius: 16px;
    vertical-align: middle;
  }
}
</style>
