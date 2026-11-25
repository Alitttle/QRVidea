<template>
  <div
    v-if="enabled"
    class="watch-brand-shell"
    :class="{ 'watch-brand-shell--mobile': mobile }"
    :lang="siteLanguage"
  >
    <header class="watch-brand-shell__header">
      <div class="watch-brand-shell__bar">
        <a class="watch-brand-shell__logo" :href="siteLink('/')">
          <img :src="officialSite + '/qrvidea.svg'" alt="QRVidea" />
        </a>
        <nav :aria-label="labels.navigation">
          <select
            v-model="siteLanguage"
            class="watch-brand-shell__language"
            :aria-label="labels.language"
          >
            <option value="es-MX" lang="es-MX">Español</option>
            <option value="en" lang="en">English</option>
            <option value="zh-CN" lang="zh-CN">简体中文</option>
          </select>
          <a class="watch-brand-shell__home" :href="siteLink('/')">{{ labels.home }}</a>
        </nav>
      </div>
    </header>
    <div class="watch-brand-shell__content">
      <slot />
    </div>
    <footer class="watch-brand-shell__footer">
      <div class="watch-brand-shell__bar">
        <span class="watch-brand-shell__footer-brand">QRVidea</span>
        <nav :aria-label="labels.information">
          <a :href="siteLink('/faq')">{{ labels.help }}</a>
          <a :href="siteLink('/privacy')">{{ labels.privacy }}</a>
          <a :href="siteLink('/terms')">{{ labels.terms }}</a>
        </nav>
      </div>
    </footer>
  </div>
  <slot v-else />
</template>

<script setup lang="ts">
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { detectLangFromLocale } from "~/composables/detectAppLang";

const props = defineProps({
  enabled: PropUtils.bool.def(false),
  mobile: PropUtils.bool.def(false),
  language: PropUtils.looseString,
});

const route = useRoute();
const { lang: appLanguage } = useAppI18n();
const officialSite = useRuntimeConfig().public.officialSiteUrl.replace(/\/+$/, "");
const copy = {
  "es-MX": {
    navigation: "Sitio web",
    language: "Idioma",
    home: "Ir al sitio",
    information: "Información",
    help: "Ayuda",
    privacy: "Privacidad",
    terms: "Términos",
  },
  en: {
    navigation: "Website",
    language: "Language",
    home: "Visit website",
    information: "Information",
    help: "Help",
    privacy: "Privacy",
    terms: "Terms",
  },
  "zh-CN": {
    navigation: "官网导航",
    language: "语言",
    home: "访问官网",
    information: "网站信息",
    help: "帮助",
    privacy: "隐私声明",
    terms: "服务条款",
  },
};

const siteLanguage = computed<keyof typeof copy>({
  get() {
    const queryLanguage = route.query.lang;
    const language = detectLangFromLocale(
      typeof queryLanguage === "string" && queryLanguage
        ? queryLanguage
        : props.language || appLanguage.value,
    );
    if (language.startsWith("zh")) return "zh-CN";
    if (language.startsWith("en")) return "en";
    return "es-MX";
  },
  set(language) {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", language);
    window.location.assign(url);
  },
});
const labels = computed(() => copy[siteLanguage.value]);

function siteLink(path: string) {
  return `${officialSite}${path}?lang=${siteLanguage.value}`;
}

</script>

<style lang="scss">
.watch-brand-shell {
  --watch-green: #064e3b;
  --watch-green-hover: #043d2e;
  --watch-ink: #202724;
  --watch-muted: #5e6964;
  --watch-line: #d9ded9;
  --watch-cream: #faf9f6;
  --watch-gutter: clamp(16px, 4vw, 36px);
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: 100vh;
  background: var(--watch-cream);
  color: var(--watch-ink);
  font-family: system-ui, sans-serif;
}

.watch-brand-shell__header,
.watch-brand-shell__footer {
  background: var(--watch-cream);
}

.watch-brand-shell__header {
  border-bottom: 1px solid var(--watch-line);
  padding: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
  background: #fff;

  nav {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.watch-brand-shell__footer {
  border-top: 1px solid var(--watch-line);
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}

.watch-brand-shell__bar {
  box-sizing: border-box;
  width: 100%;
  max-width: 1200px;
  min-height: 64px;
  margin-inline: auto;
  padding-inline: var(--watch-gutter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.watch-brand-shell__logo {
  display: inline-flex;
  align-items: center;
  min-height: 44px;

  img {
    display: block;
    width: clamp(100px, 16vw, 136px);
    height: 36px;
    object-fit: contain;
    object-position: left center;
  }
}

.watch-brand-shell__home {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding-inline: 16px;
  border-radius: 12px;
  background: var(--watch-green);
  color: #fff;
  font-size: 14px;
  font-weight: 650;
  text-decoration: none;

  &:hover {
    background: var(--watch-green-hover);
    color: #fff;
  }
}

.watch-brand-shell__language {
  min-height: 40px;
  max-width: 100%;
  padding: 0 6px;
  border: 1px solid var(--watch-line);
  border-radius: 10px;
  background: #fff;
  color: var(--watch-ink);
  font: inherit;
  font-size: 13px;
}

.watch-brand-shell :is(a, select):focus-visible {
  outline: 2px solid var(--watch-green);
  outline-offset: 4px;
}

.watch-brand-shell__footer {
  color: var(--watch-muted);
  font-size: 13px;

  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0 clamp(12px, 2.5vw, 24px);
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--watch-green);
    text-decoration: none;
    white-space: nowrap;

    &:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }
}

.watch-brand-shell__footer-brand {
  font-weight: 650;
}

.watch-brand-shell__content {
  min-width: 0;
  min-height: 0;
}

.watch-brand-shell:not(.watch-brand-shell--mobile) {
  .watch-brand-shell__content {
    padding-block: clamp(24px, 4vw, 54px);
    background: linear-gradient(180deg, #edf5ef, var(--watch-cream) 22rem);
  }

  .p-pc-video-layout-page {
    min-height: 0;
  }

  .p-pc-video-layout {
    min-width: 0;
    padding-top: 0;
    color: var(--watch-ink);
  }

  .p-pc-video-layout__body {
    padding: 0 var(--watch-gutter) !important;
  }

  .p-pc-video-layout__player-section,
  .p-pc-video-layout__container {
    border: 1px solid var(--watch-line);
    border-radius: 18px;
    box-shadow: 0 14px 36px rgb(6 78 59 / 9%);
  }

  .p-pc-video-layout__player-wrap {
    background: #000;
  }

  .p-pc-video-layout__player-info {
    padding: clamp(16px, 2.5vw, 24px);
  }

  .p-pc-video-layout__player-info-top {
    height: auto;
    min-height: 32px;
    gap: 12px;
  }

  .p-pc-video-layout__player-title {
    --line-clamp: 2;
    font-size: clamp(18px, 2vw, 24px);
  }

  .c-pc-player__title {
    display: none;
  }
}

.watch-brand-shell--mobile {
  position: fixed;
  inset: 0;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;

  .watch-brand-shell__header .watch-brand-shell__bar {
    min-height: 52px;
    gap: 8px;
  }

  .watch-brand-shell__home {
    padding-inline: 10px;
    white-space: nowrap;
  }

  .watch-brand-shell__footer .watch-brand-shell__bar {
    min-height: 44px;
    gap: 12px;
  }

  .p-mobile-video-layout {
    position: relative;
    inset: auto;
  }
}

.watch-brand-shell .c-pc-player__play-btn,
.watch-brand-shell .c-mobile-player-item__play-btn {
  border-color: rgb(255 255 255 / 75%);
  background: var(--watch-green);

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 3px;
  }
}

@media (max-width: 360px) {
  .watch-brand-shell--mobile {
    --watch-gutter: 12px;

    .watch-brand-shell__logo img {
      width: 88px;
    }

    .watch-brand-shell__language {
      padding-inline: 4px;
      font-size: 12px;
    }

    .watch-brand-shell__home {
      font-size: 13px;
    }

    .watch-brand-shell__footer-brand {
      display: none;
    }
  }
}
</style>
