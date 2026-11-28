<template>
  <div v-if="hasUser" class="account-summary">
    <div v-if="collapsed" class="account-summary__compact">
      <button
        type="button"
        class="account-summary__compact-avatar"
        :title="cardName"
        :aria-label="t('sidebar_account.open_account')"
        @click="goAccount"
      >
        {{ avatarText }}
      </button>
    </div>
    <section v-else class="account-summary__card">
      <button
        type="button"
        class="account-summary__identity"
        :aria-label="t('sidebar_account.open_account')"
        @click="goAccount"
      >
        <span class="account-summary__avatar" aria-hidden="true">
          {{ avatarText }}
        </span>
        <span class="account-summary__identity-copy">
          <strong>{{ cardName }}</strong>
        </span>
      </button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { ynToBool } from '@/utils/yn-to-bool';

withDefaults(defineProps<{ collapsed?: boolean }>(), { collapsed: false });
const router = useRouter();
const { t } = useI18n();
const { userInfo } = storeToRefs(useUserInfoStore());

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email || userInfo.value?.childEmail)
);

const cardName = computed(
  () =>
    userInfo.value?.childusername ||
    userInfo.value?.name ||
    userInfo.value?.email?.split('@')[0] ||
    userInfo.value?.childEmail?.split('@')[0] ||
    'QRVidea'
);

const avatarText = computed(() => {
  const name = cardName.value.trim() || 'Q';
  return Array.from(name)[0]?.toUpperCase() || 'Q';
});

function isChildAccount(): boolean {
  return ynToBool(userInfo.value?.isChild);
}

function goAccount() {
  router.push(
    isChildAccount() ? '/secure/change-password' : '/secure/account-info'
  );
}
</script>

<style scoped lang="scss">
.account-summary {
  flex: 0 0 auto;
  min-width: 0;
}

.account-summary__card {
  margin: 0 10px 12px;
  padding: 10px;
  border: 1px solid #DCEBE7;
  border-radius: 15px;
  background:
    radial-gradient(circle at 95% 0%, rgb(20 184 166 / 9%), transparent 38%),
    #FFFFFF;
  box-shadow: 0 9px 24px rgb(15 23 42 / 6%);
}

.account-summary__identity {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 9px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.account-summary__avatar {
  display: inline-flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #0F766E;
  box-shadow: 0 7px 16px rgb(15 118 110 / 18%);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 780;
}

.account-summary__identity-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0;
}

.account-summary__identity-copy strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__identity-copy strong {
  color: #1E293B;
  font-size: 12px;
  font-weight: 760;
}

.account-summary__compact {
  display: flex;
  justify-content: center;
  padding: 0 0 12px;
}

.account-summary__compact-avatar {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: #0F766E;
  color: #FFFFFF;
  font-weight: 780;
  cursor: pointer;
}
</style>
