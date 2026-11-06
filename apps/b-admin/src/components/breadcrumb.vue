<!-- @file 面包屑导航 -->
<template>
  <div v-if="showBreadCrumb" class="c-breadcrumb-nav" :style="breadcrumbStyle">
    <!-- 页面标题 -->
    <!-- <div class="c-breadcrumb-nav__title">{{ pageTitle }}</div> -->

    <!-- 面包屑 -->
    <plv-breadcrumb
      class="c-breadcrumb-nav__comp"
      use-router-link
      separator="/"
    >
      <plv-breadcrumb-item
        v-for="(item, index) in breadcrumbList"
        :key="index"
        :to="item.to"
      >
        <span>{{ item.text }}</span>
      </plv-breadcrumb-item>
    </plv-breadcrumb>

    <template v-if="breadcrumbContentObj">
      <span class="c-breadcrumb-nav__name plv-ml-8">（</span>
      <span
        class="c-breadcrumb-nav__name c-breadcrumb-nav__name__text plv-text-truncate"
      >
        {{ breadcrumbContentObj.name }}
      </span>
      <span
        v-if="breadcrumbContentObj.desc"
        class="c-breadcrumb-nav__name c-breadcrumb-nav__name__line"
      >
        -
      </span>
      <span v-if="breadcrumbContentObj.desc" class="c-breadcrumb-nav__name">
        {{ breadcrumbContentObj.desc }}
      </span>
      <span class="c-breadcrumb-nav__name">）</span>
    </template>

    <!-- 面包屑右侧内容 -->
    <div
      v-show="breadcrumbRightVisible"
      class="c-breadcrumb-nav__right"
      data-breadcrumb-right
    ></div>
  </div>
</template>

<script>
import { useCommonStore } from '@/store/common';
import {
  Breadcrumb as PlvBreadcrumb,
  BreadcrumbItem as PlvBreadcrumbItem
} from '@polyv/polyv-ui/lib-admin';

export default {
  components: {
    PlvBreadcrumb,
    PlvBreadcrumbItem
  },
  setup() {
    const commonStore = useCommonStore();

    return {
      commonStore
    };
  },
  computed: {
    breadcrumbRightVisible() {
      return this.commonStore.breadcrumbRightVisible;
    },
    breadcrumbContent() {
      return this.commonStore.breadcrumbContent;
    },
    breadcrumbContentObj() {
      if (!this.breadcrumbContent) {
        return;
      }

      if (typeof this.breadcrumbContent !== 'object') {
        return {
          name: this.breadcrumbContent
        };
      }

      return this.breadcrumbContent;
    },
    // 获取当前的路由path信息
    currentPath() {
      return this.$route.path;
    },
    // 通过当前path判断是否展示（AI相关功能暂时移除）
    isShowAiStep() {
      return false;
    },
    // 页面标题
    pageTitle() {
      const meta = this.$route.meta || {};
      const { title, pageTitle } = meta;
      return pageTitle || title;
    },
    // 面包屑外层样式
    breadcrumbStyle() {
      const meta = this.$route.meta || {};
      const {
        breadcrumbMargin = 0,
        breadcrumbPadding,
        breadcrumbHeight
      } = meta;
      return {
        marginBottom: `${breadcrumbMargin}px`,
        padding: breadcrumbPadding,
        height: breadcrumbHeight
      };
    },
    // 面包屑导航列表
    breadcrumbList() {
      const list = [];
      this.$route.matched.forEach((item) => {
        const metaTitle = this.getRouterMetaTitle(item.meta);

        if (!item.path || item.meta?.ignoreBreadcrumb || !metaTitle) {
          return;
        }

        const prefixs =
          item.meta?.useDynamicBreadcrumb &&
          this.commonStore.breadcrumbPrefixsOverride?.length
            ? this.commonStore.breadcrumbPrefixsOverride
            : item.meta?.breadcrumbPrefixs;
        if (prefixs) {
          list.push(
            ...prefixs.map((prefix) => ({
              text: prefix.textKey ? this.$t(prefix.textKey) : prefix.text,
              to: prefix.to
            }))
          );
        }

        if (item.meta?.breadcrumbRecord) {
          list.push({
            text: metaTitle,
            to: this.formatePath(item.path)
          });
        } else {
          list.push({
            text: metaTitle
          });
        }
      });

      if (list.length) {
        list[list.length - 1].to = undefined;
      }

      return list;
    },
    showBreadCrumb() {
      // 如果路由meta中设置了hideBreadcrumb则不显示面包屑
      const meta = this.$route.meta || {};
      return !meta.hideBreadcrumb;
    }
  },
  methods: {
    getRouterMetaTitle(meta) {
      const { title, pageTitle, titleKey, pageTitleKey } = meta;
      const key = pageTitleKey || titleKey;
      if (key) {
        return this.$t(key);
      }
      return pageTitle || title;
    },
    formatePath(path) {
      const params = this.$route.params || {};
      for (const key in params) {
        path = path.replace(`:${key}`, params[key]);
      }
      return path;
    }
  }
};
</script>

<style lang="scss">
.c-breadcrumb-nav {
  height: 68px;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  position: relative;
  z-index: 3;
  white-space: nowrap;

  .c-breadcrumb-nav__title {
    font-size: 20px;
    color: #172554;
    line-height: 28px;
    margin-right: 24px;
    flex-shrink: 0;
  }

  .c-breadcrumb-nav__right {
    margin-left: auto;
    white-space: nowrap;
  }
}

.c-breadcrumb-nav__name {
  font-size: 14px;
  color: #475569;
}

.c-breadcrumb-nav__name__line {
  margin-left: 4px;
  margin-right: 4px;
}
.c-breadcrumb-nav__comp {
  font-size: 16px !important;
  line-height: 24px;

  .plv-breadcrumb__item__separator {
    font-size: 12px;
    color: #64748B;
    margin-left: 8px !important;
    margin-right: 8px !important;
  }

  .plv-breadcrumb-item:last-of-type {
    color: #172554;
  }
}
</style>
