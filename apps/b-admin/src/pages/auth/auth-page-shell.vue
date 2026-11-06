<template>
  <div class="g-layout p-pc-page auth-page">
    <div class="c-header">
      <div class="c-header__logo">
        <a
          class="c-header__official-back"
          :href="BRAND_SITE_URL"
          :aria-label="t('login_page.back_official')"
        >
          <span aria-hidden="true">←</span>
          {{ t('login_page.back_official') }}
        </a>
      </div>
      <ul class="c-header__nav">
        <li class="c-header__nav-lang">
          <plv-dropdown trigger="click">
            <span class="c-header__nav-lang-trigger">
              {{ currentLangLabel }}
            </span>
            <plv-dropdown-menu slot="dropdown">
              <plv-dropdown-item
                v-for="(item, index) in languageOptions"
                :key="`auth-lang-${index}`"
                @click="onPickLanguage(item.value)"
              >
                <span
                  class="c-header__nav-lang-option"
                  :class="{
                    'c-header__nav-lang-option--current':
                      item.value === currentLanguage
                  }"
                >
                  {{ item.label }}
                </span>
              </plv-dropdown-item>
            </plv-dropdown-menu>
          </plv-dropdown>
        </li>
      </ul>
    </div>

    <div class="c-main-container">
      <div class="c-main">
        <div class="c-main__right">
          <div class="c-login">
            <div class="c-login__main">
              <slot />
            </div>
            <div v-if="$slots.footer" class="c-login__footer">
              <slot name="footer" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <footer class="c-footer">
      <p class="c-footer__info">
        {{ t('login_page.footer_powered') }}
        <a :href="BRAND_SITE_URL" target="_blank" rel="noopener noreferrer">
          {{ BRAND_NAME }}
        </a>
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import {
  Dropdown as PlvDropdown,
  DropdownMenu as PlvDropdownMenu,
  DropdownItem as PlvDropdownItem
} from '@polyv/polyv-ui/lib-admin';
import { BRAND_NAME, BRAND_SITE_URL } from '@/constants/brand';
import { switchAppLanguage, useI18n } from '@/intl/i18n';
import { useSystemSettingStore, Language } from '@/store/system-setting';

const { t } = useI18n();
const systemSettingStore = useSystemSettingStore();
const { language: currentLanguage } = storeToRefs(systemSettingStore);

const LANGUAGE_ORDER: Language[] = [
  Language.ES_ES,
  Language.ZH_CN,
  Language.ZH_TW,
  Language.EN_US,
  Language.KO_KR,
  Language.JA_JP
];

const languageOptions = computed(() =>
  LANGUAGE_ORDER.map((value) => ({
    value,
    label: t(`common_nav.lang_${value}`)
  }))
);

const currentLangLabel = computed(() =>
  t(`common_nav.lang_${currentLanguage.value}`)
);

async function onPickLanguage(lang: Language) {
  await switchAppLanguage(lang);
}
</script>

<style scoped lang="scss">
@import './auth-page.scss';
</style>
