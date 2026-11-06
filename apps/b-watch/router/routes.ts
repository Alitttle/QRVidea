import type { RouteRecordRaw } from "vue-router";
import { RouterName } from "./router-name";

const VideoPage = defineAsyncComponent(
  () => import("~/views/video-page/index.vue"),
);
const SharePage = defineAsyncComponent(
  () => import("~/views/share-page/index.vue"),
);
const FooterPolicy = defineAsyncComponent(
  () => import("~/views/footer/policy.vue"),
);

export const routes: RouteRecordRaw[] = [
  {
    path: "/videos/privacy-policy.html",
    name: RouterName.PrivacyPolicy,
    component: () => import("~/views/footer/policy.vue"),
    meta: {
      analysisSlug: (realPath: string, realSlugs: string[]) => {
        if (
          realPath === "/videos/privacy-policy.html" &&
          realSlugs.length === 0
        ) {
          return {
            result: true,
            component: FooterPolicy,
            routerParams: {},
          };
        }

        return {
          result: false,
        };
      },
    },
  },
  {
    path: "/videos/terms-of-use.html",
    name: RouterName.TermsOfUse,
    component: () => import("~/views/footer/policy.vue"),
    meta: {
      analysisSlug: (realPath: string, realSlugs: string[]) => {
        if (
          realPath === "/videos/terms-of-use.html" &&
          realSlugs.length === 0
        ) {
          return {
            result: true,
            component: FooterPolicy,
            routerParams: {},
          };
        }

        return {
          result: false,
        };
      },
    },
  },
  {
    path: "/videos/share/:p1/:p2?",
    name: RouterName.MaterialShare,
    component: () => import("~/views/share-page/index.vue"),
    meta: {
      analysisSlug: (realPath: string, realSlugs: string[]) => {
        if (realSlugs[0] === "share" && realSlugs.length > 1) {
          return {
            result: true,
            component: SharePage,
            routerParams: {
              slug: realSlugs.slice(1),
            },
          };
        }
        return {
          result: false,
        };
      },
    },
  },
  {
    path: "/videos/:p1/:p2?/:p3?",
    name: RouterName.VideoVod,
    component: () => import("~/views/video-page/index.vue"),
    beforeEnter: (_to, from, next) => {
      const videoStore = useVideoStore();
      videoStore.setFromRouter(from);
      next();
    },
    meta: {
      analysisSlug: (realPath: string, realSlugs: string[]) => {
        if (realPath.startsWith("/") && realSlugs.length) {
          return {
            result: true,
            component: VideoPage,
            routerParams: {
              p1: realSlugs[0],
              p2: realSlugs[1],
              p3: realSlugs[2],
            },
          };
        }

        return {
          result: false,
        };
      },
      // 由于播放页路由的特殊性，这里需要放到最后来匹配，优先让其他路由匹配成功
      analysisSlugPriority: 100,
    },
  },
  {
    path: "/",
    redirect: {
      name: RouterName.HomePage,
    },
  },
  {
    path: "/:categoryId",
    redirect: {
      name: RouterName.CategoryPage,
    },
  },
  {
    path: "/videoslide/:slideId",
    redirect: {
      name: RouterName.VideoSlide,
    },
  },
];
