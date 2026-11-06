import { defineComponent, h } from "vue";

/** 本地没有 @kingsway/video-catalog 时的空实现。类型用 any，避免和正式包签名对不上时挡住页面。 */
const EmptyView = defineComponent({
  name: "CatalogStub",
  setup(_, { slots }) {
    return () => h("div", slots.default?.());
  },
});

export const CatalogPageChrome = EmptyView;
export const CatalogSocialIcon = EmptyView;
export const CatalogPageView = EmptyView;
export const SwipeStageView = EmptyView;

export function contactsToPlayerPlugins(..._args: any[]): any {
  return {
    whatsapp: undefined,
    socialShare: undefined,
    inquiryForm: { formFields: [] },
  };
}

export function catalogInquiryFormToPlayer(..._args: any[]): any {
  return { formFields: [] };
}

export function catalogShareToPlayer(..._args: any[]): any {
  return undefined;
}

export function catalogWhatsappToPlayer(..._args: any[]): any {
  return undefined;
}

export function catalogCssImageUrl(..._args: any[]): string {
  return "";
}

export function catalogDisplayImageUrl(..._args: any[]): string {
  return "";
}

export function catalogPlainText(value?: any): string {
  return value == null ? "" : String(value);
}

export function canPreviewCatalogVideo(..._args: any[]): boolean {
  return false;
}

export function isCatalogLibraryVideoId(..._args: any[]): boolean {
  return false;
}

export function splitCatalogPlaybackUrl(..._args: any[]): any {
  return { playbackUrl: "", coverUrl: "", fileUrl: "", m3u8Url: "" };
}

export function inferCatalogCoverUrl(..._args: any[]): string {
  return "";
}

export function resolveNavLogoUrl(..._args: any[]): string {
  return "";
}

export type ContactSettings = Record<string, any>;
export type CatalogDevice = string;
export type CatalogShellDocument = Record<string, any>;
export type NavigationItem = Record<string, any>;
export type SocialLink = Record<string, any>;
export type MediaItem = {
  id: string;
  name: string;
  url: string;
  duration?: number;
  linkName?: string;
  [key: string]: any;
};
export type PageBlock = {
  kind?: string;
  visible?: boolean;
  videos?: MediaItem[];
  seriesEntryPageId?: string;
  [key: string]: any;
};
export type PageContentDocument = {
  blocks?: PageBlock[];
  schemaVersion?: number;
  [key: string]: any;
};
export type PageType = string;
export type ContactShare = { enabled?: boolean; platforms?: Record<string, any> };
