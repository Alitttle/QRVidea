<template>
  <page-container :error-data="errorData">
    <form
      v-if="detail?.passwordRequired"
      class="p-share-page__password"
      @submit.prevent="submitPassword"
    >
      <input
        v-model="password"
        type="password"
        autocomplete="current-password"
      >
      <button type="submit">
        Open
      </button>
    </form>
    <img
      v-else-if="detail && isImage && detail.url"
      class="p-share-page__direct"
      :src="detail.url"
      :alt="detail.name"
    >
    <iframe
      v-else-if="detail && canEmbed && detail.url"
      class="p-share-page__direct"
      :src="detail.url"
      :title="detail.name"
    />
  </page-container>
</template>

<script setup lang="ts">
import PageContainer from "~/components/common/page-container/index.vue";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useRouterParams } from "~/hooks/use-router-params";

interface MaterialShareDetail {
  id: number;
  name: string;
  type: "image" | "document";
  materialType: string;
  fsize?: string;
  linkName?: string;
  passwordRequired?: boolean;
  url?: string;
}

const password = ref("");
const { routerParams } = useRouterParams<{
  slug?: string | string[];
  p1?: string;
  p2?: string;
}>();

const slugs = computed(() => {
  const raw = routerParams.value.slug;
  if (Array.isArray(raw)) {
    return raw.filter(Boolean).map(String);
  }
  if (typeof raw === "string" && raw) {
    return [raw];
  }
  return [routerParams.value.p1, routerParams.value.p2].filter(Boolean) as string[];
});

const userId = computed(() => (slugs.value.length > 1 ? slugs.value[0] : undefined));
const linkName = computed(() => slugs.value[slugs.value.length - 1] || "");

const { getProjectEnv } = useProjectEnv();
const { getKingswayApi, errorData } = useAxios(useAxiosArgs(getProjectEnv));

const { data, refresh } = await useAsyncData<MaterialShareDetail | null>(
  `material-share-${userId.value || ""}-${linkName.value}`,
  async () => {
    if (!linkName.value) {
      return null;
    }
    const path = userId.value
      ? `/vod/material/share/v2/${userId.value}/${encodeURIComponent(linkName.value)}.json`
      : `/vod/material/share/${encodeURIComponent(linkName.value)}.json`;
    const { data: payload } = await getKingswayApi().get<MaterialShareDetail>(path, {
      params: password.value ? { password: password.value } : undefined,
      catchError: true,
    });
    return payload ?? null;
  },
);

const detail = computed<MaterialShareDetail | null>(() => data.value ?? null);

const extLabel = computed(() => {
  const raw = (detail.value?.materialType || detail.value?.name || "").split(".").pop();
  return (raw || "FILE").toUpperCase().slice(0, 5);
});

const isImage = computed(() => detail.value?.type === "image");
const canEmbed = computed(() => {
  const ext = extLabel.value.toLowerCase();
  return ext === "pdf" || ext === "txt";
});

const shouldDownload = computed(() => {
  const item = detail.value;
  return Boolean(item?.url && !item.passwordRequired && !isImage.value && !canEmbed.value);
});

useHead(() => ({
  title: detail.value?.name || "Share",
}));

watch(
  shouldDownload,
  (ready) => {
    const url = detail.value?.url;
    if (ready && url) {
      navigateTo(url, { external: true, replace: true });
    }
  },
  { immediate: true },
);

async function submitPassword() {
  await refresh();
}
</script>

<style lang="scss" scoped>
.p-share-page__direct {
  display: block;
  width: 100vw;
  height: 100vh;
  border: 0;
  background: #fff;
  object-fit: contain;
}

.p-share-page__password {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  gap: 12px;

  input {
    width: min(280px, 80vw);
    height: 40px;
    padding: 0 12px;
    border: 1px solid #ddd;
    border-radius: 6px;
  }

  button {
    width: 88px;
    height: 36px;
    border: 0;
    border-radius: 6px;
    background: #333;
    color: #fff;
    cursor: pointer;
  }
}

</style>
