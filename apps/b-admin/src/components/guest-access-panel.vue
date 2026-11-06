<template>
  <section
    class="guest-access-panel"
    :class="{ 'guest-access-panel--compact': compact }"
    aria-live="polite"
  >
    <div class="guest-access-panel__intro">
      <span class="guest-access-panel__badge">
        <i aria-hidden="true">i</i>
        {{ accessCopy.badge }}
      </span>
      <h2>{{ accessCopy.title }}</h2>
      <p>{{ accessCopy.description }}</p>
    </div>

    <div class="guest-access-panel__scope">
      <div class="guest-access-panel__scope-item is-open">
        <strong>{{ accessCopy.availableLabel }}</strong>
        <span>{{ accessCopy.available }}</span>
      </div>
      <div class="guest-access-panel__scope-item is-locked">
        <strong>{{ accessCopy.restrictedLabel }}</strong>
        <span>{{ accessCopy.restricted }}</span>
      </div>
    </div>

    <footer class="guest-access-panel__actions">
      <button type="button" @click="openAuth('login')">
        {{ accessCopy.login }}
      </button>
      <button type="button" class="is-secondary" @click="openAuth('register')">
        {{ accessCopy.register }}
      </button>
      <button
        type="button"
        class="is-primary"
        :disabled="trialStarting"
        @click="startTrial"
      >
        {{ trialStarting ? accessCopy.starting : accessCopy.trial }}
      </button>
    </footer>

    <p v-if="trialError" class="guest-access-panel__error" role="alert">
      {{ trialError }}
    </p>
  </section>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { startTrialSession } from '@/apis/auth';
import { useRouter } from '@/hooks/use-router';
import { useSystemSettingStore } from '@/store/system-setting';
import { useUserInfoStore } from '@/store/user-info';
import { openAuthEntry, type AuthEntryMode } from '@/utils/auth-entry';
import {
  buildGuestAccessCopy,
  type GuestAccessContext
} from '@/utils/guest-access-copy';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';

const props = withDefaults(
  defineProps<{
    context: GuestAccessContext;
    compact?: boolean;
  }>(),
  {
    compact: false
  }
);

const router = useRouter();
const systemSettingStore = useSystemSettingStore();
const userInfoStore = useUserInfoStore();
const { language } = storeToRefs(systemSettingStore);
const trialStarting = ref(false);
const trialError = ref('');

const accessCopy = computed(() =>
  buildGuestAccessCopy(language.value, props.context)
);

const returnPath = computed(() => {
  const paths: Record<GuestAccessContext, string> = {
    overview: '/secure/overview',
    videos: '/secure/video',
    pages: '/secure/custom-page',
    users: '/secure/user-list',
    materials: '/secure/material',
    account: '/secure/account-info',
    team: '/secure/team-collaboration',
    editor: '/secure/custom-page/create',
    trial: '/secure/dashboard'
  };
  return paths[props.context];
});

function openAuth(mode: AuthEntryMode) {
  openAuthEntry(mode, returnPath.value);
}

async function startTrial() {
  if (trialStarting.value) return;
  trialStarting.value = true;
  trialError.value = '';
  try {
    await startTrialSession();
    userInfoStore.clearUserInfo();
    await router.push(returnPath.value);
  } catch (error) {
    trialError.value = formatRequestErrorMessage(
      error,
      accessCopy.value.error
    );
  } finally {
    trialStarting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.guest-access-panel {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 18px 24px;
  margin: 16px 0 4px;
  padding: 20px 22px;
  border: 1px solid #cce8df;
  border-radius: 18px;
  background:
    radial-gradient(circle at 100% 0, rgb(37 99 235 / 8%), transparent 34%),
    radial-gradient(circle at 0 100%, rgb(15 118 110 / 10%), transparent 36%),
    linear-gradient(145deg, #f8fdfb, #f4f9ff);
  box-shadow: 0 12px 32px rgb(15 118 110 / 6%);
}

.guest-access-panel__intro {
  min-width: 0;
}

.guest-access-panel__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #0f766e;
  font-size: 10px;
  font-weight: 760;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.guest-access-panel__badge i {
  display: inline-flex;
  width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #dff5ef;
  font-size: 10px;
  font-style: normal;
}

.guest-access-panel h2 {
  margin: 8px 0 0;
  color: #172554;
  font-size: 21px;
  line-height: 1.25;
}

.guest-access-panel__intro > p {
  margin: 7px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.7;
}

.guest-access-panel__scope {
  display: grid;
  gap: 8px;
}

.guest-access-panel__scope-item {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid rgb(15 118 110 / 9%);
  border-radius: 11px;
  background: rgb(255 255 255 / 74%);
  font-size: 11px;
  line-height: 1.55;
}

.guest-access-panel__scope-item strong {
  color: #0f766e;
  font-size: 10px;
}

.guest-access-panel__scope-item span {
  color: #475569;
}

.guest-access-panel__scope-item.is-locked {
  border-color: rgb(194 65 12 / 11%);
  background: rgb(255 250 244 / 82%);
}

.guest-access-panel__scope-item.is-locked strong {
  color: #c2410c;
}

.guest-access-panel__actions {
  display: flex;
  grid-column: 1 / -1;
  flex-wrap: wrap;
  gap: 8px;
}

.guest-access-panel__actions button {
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid #d8e9e4;
  border-radius: 10px;
  background: #ffffff;
  color: #334155;
  font: 650 12px/1 inherit;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    color 150ms ease,
    background 150ms ease;
}

.guest-access-panel__actions button:hover:not(:disabled) {
  border-color: #14b8a6;
  color: #0f766e;
}

.guest-access-panel__actions .is-secondary {
  color: #0f766e;
}

.guest-access-panel__actions .is-primary {
  border-color: #0f766e;
  background: #0f766e;
  color: #ffffff;
}

.guest-access-panel__actions .is-primary:hover:not(:disabled) {
  border-color: #115e59;
  background: #115e59;
  color: #ffffff;
}

.guest-access-panel__actions button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.guest-access-panel__error {
  grid-column: 1 / -1;
  margin: -8px 0 0;
  color: #b42318;
  font-size: 11px;
}

.guest-access-panel--compact {
  grid-template-columns: minmax(0, 1fr) minmax(300px, 0.8fr);
  margin: 0 0 12px;
  padding: 16px 18px;
  border-radius: 14px;
}

.guest-access-panel--compact h2 {
  font-size: 17px;
}

.guest-access-panel--compact .guest-access-panel__intro > p {
  font-size: 11px;
}

@media (width <= 900px) {
  .guest-access-panel,
  .guest-access-panel--compact {
    grid-template-columns: 1fr;
  }
}

@media (width <= 640px) {
  .guest-access-panel {
    padding: 16px;
  }

  .guest-access-panel__scope-item {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .guest-access-panel__actions button {
    flex: 1 1 150px;
  }
}
</style>
