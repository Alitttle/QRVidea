<template>
  <div style="width: 100vw; height: 100vh; display: flex">
    <div
      style="
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      "
    >
      <div
        v-if="pageData.code"
        style="font-size: 100px; font-weight: bold; color: var(--brand-color)"
      >
        {{ pageData.code }}
      </div>
      <div style="margin-top: 24px; font-size: 24px; font-weight: bold">
        {{ pageData.title }}
      </div>
      <div
        v-if="pageData.desc"
        style="
          font-size: 16px;
          opacity: 0.6;
          margin-top: 24px;
          max-width: 550px;
          text-align: center;
          line-height: 20px;
        "
      >
        {{ pageData.desc }}
      </div>
      <div
        v-if="
          pageData.showBack && route.name !== RouterName.HomePage && isCname()
        "
        style="
          cursor: pointer;
          display: inline-flex;
          justify-content: center;
          flex-wrap: nowrap;
          white-space: nowrap;
          align-items: center;
          outline: none;
          box-sizing: border-box;
          transition: 0.3s;
          position: relative;
          text-decoration: none !important;
          padding: 0 16px;
          height: 40px;
          line-height: 40px;
          border-radius: 20px;
          background: var(--brand-color);
          color: var(--brand-text-color);
          margin-top: 24px;
        "
        @click="handleBackToHome"
      >
        {{ $t("error.backToHome") }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLocation } from "~/hooks/use-location";
import { RouterName } from "~/router/router-name";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  errorCode: PropUtils.number,
  errorMessage: PropUtils.string,
});

const { t } = useI18n();

const route = useRoute();
const router = useRouter();

const { isCname } = useLocation();

const pageData = computed(() => {
  let code: number | undefined;
  let title = t("error.title");
  let desc = "";
  let showBack = false;

  switch (props.errorCode) {
    case 404:
      code = 404;
      title = t("error.title404");
      desc = t("error.desc404");
      showBack = true;
      break;
    default:
      code = props.errorCode;
      if (props.errorMessage) {
        title = props.errorMessage;
      }
      break;
  }

  return {
    code,
    title,
    desc,
    showBack,
  };
});

function handleBackToHome() {
  router.replace({
    name: RouterName.HomePage,
  });
}
</script>

<!-- 使用内联样式替代CSS类，避免额外的CSS请求 -->
