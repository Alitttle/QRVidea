<template>
  <div class="forbidden-container">
    <div class="forbidden-content">
      <div class="icon-wrapper">
        <img src="/images/block.svg" :alt="t('forbiddenTitle')" class="block-icon" />
      </div>
      <p class="forbidden-text">{{ t('forbiddenText') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
// 设置页面元信息
useHead({
  title: t('forbiddenTitle')
})
</script>

<style scoped>
.forbidden-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background-color: #ffffff;
  padding: 20px;
}

.forbidden-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 500px;
  width: 100%;
}

.icon-wrapper {
  width: 280px;
  height: 200px;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 20px;
  border-radius: 8px;
}

.block-icon {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.forbidden-text {
  font-size: 16px;
  color: #999999;
  text-align: center;
  margin: 0;
  line-height: 1.5;
}
</style>
