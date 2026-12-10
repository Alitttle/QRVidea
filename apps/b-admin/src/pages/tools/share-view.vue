<template>
  <main class="share-view">
    <header class="share-view__bar">
      <router-link class="share-view__home" to="/">
        <span aria-hidden="true">←</span>
        <span>{{ copy.backHome }}</span>
      </router-link>
      <strong>{{ copy.shareTitle }}</strong>
    </header>

    <section v-if="record && objectUrl" class="share-view__card">
      <h1>{{ record.name }}</h1>
      <p class="share-view__meta">{{ sizeLabel }}</p>
      <img v-if="record.type === 'image'" :src="objectUrl" :alt="record.name" />
      <video
        v-else-if="record.type === 'video'"
        :src="objectUrl"
        controls
        playsinline
      ></video>
      <audio
        v-else-if="record.type === 'audio'"
        :src="objectUrl"
        controls
      ></audio>
      <a
        v-else
        class="share-view__download"
        :href="objectUrl"
        :download="record.name"
      >
        {{ record.name }}
      </a>
      <a
        v-if="record.type !== 'file'"
        class="share-view__download"
        :href="objectUrl"
        :download="record.name"
      >
        {{ copy.downloadOriginal }}
      </a>
    </section>

    <section v-else-if="loading" class="share-view__card">
      {{ copy.shareTitle }}
    </section>
    <section v-else class="share-view__card share-view__card--empty">
      <p>{{ copy.shareMissing }}</p>
      <router-link class="share-view__cta" to="/">
        {{ copy.backHome }}
      </router-link>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from '@/hooks/use-router';
import { readShareRecord, type ShareType } from '@/utils/local-share-store';
import { isSharedVideoId, readSharedMedia } from '@/utils/overview-video-share';
import { useHomeGenCopy } from '@/pages/overview/home-gen-copy';

const route = useRoute();
const copy = useHomeGenCopy();
const record = ref<{ type: ShareType; name: string; size: number } | null>(null);
const objectUrl = ref('');
const loading = ref(true);
const remoteRequest = new AbortController();

const sizeLabel = computed(() => {
  const bytes = record.value?.size || 0;
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  const step = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const num = bytes / Math.pow(1024, step);
  return (num >= 100 ? Math.round(num) : num.toFixed(1)) + ' ' + units[step];
});

onMounted(async () => {
  const id = String(route.params.id || '');
  try {
    if (isSharedVideoId(id)) {
      const found = await readSharedMedia(id, remoteRequest.signal);
      if (found && !remoteRequest.signal.aborted) {
        record.value = found;
        objectUrl.value = found.url;
      }
    } else {
      const found = await readShareRecord(id);
      if (found && !remoteRequest.signal.aborted) {
        record.value = { type: found.type, name: found.name, size: found.blob.size };
        objectUrl.value = URL.createObjectURL(found.blob);
      }
    }
  } catch {
    // The existing unavailable state also covers a failed remote lookup.
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  remoteRequest.abort();
  if (objectUrl.value.startsWith('blob:')) URL.revokeObjectURL(objectUrl.value);
});
</script>

<style scoped lang="scss">
.share-view {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 22px 18px 48px;
  background: #f8fafc;
}

.share-view__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto 18px;
}

.share-view__bar strong {
  color: #172554;
  font-size: 14px;
}

.share-view__home {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #ffffff;
  color: #172554;
  font-size: 12.5px;
  font-weight: 620;
  text-decoration: none;
}

.share-view__home:hover {
  border-color: #0f766e;
  color: #0f766e;
}

.share-view__card {
  max-width: 860px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  justify-items: start;
  padding: 22px;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: #ffffff;
}

.share-view__card h1 {
  margin: 0;
  color: #172554;
  font-size: 20px;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}

.share-view__meta {
  margin: 0;
  color: #64748b;
  font-size: 12px;
}

.share-view__card img,
.share-view__card video {
  max-width: 100%;
  border-radius: 12px;
}

.share-view__card audio {
  width: 100%;
}

.share-view__download {
  display: inline-block;
  padding: 10px 18px;
  border-radius: 999px;
  background: #c2410c;
  color: #ffffff;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.share-view__card--empty p {
  margin: 0;
  color: #475569;
  font-size: 13.5px;
  line-height: 1.7;
}

.share-view__cta {
  padding: 10px 18px;
  border-radius: 999px;
  background: #0f766e;
  color: #ffffff;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
}

@media (width <= 640px) {
  .share-view__bar {
    flex-wrap: wrap;
  }

  .share-view__card {
    padding: 16px;
  }

  .share-view__home,
  .share-view__cta,
  .share-view__download {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    max-width: 100%;
    line-height: 1.4;
  }
}
</style>
