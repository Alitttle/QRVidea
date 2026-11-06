import type { ContactShare } from "@kingsway/video-catalog";

/** SSOT platforms under contacts.share.platforms */
export type CatalogSharePlatform =
  | "linkedin"
  | "whatsapp"
  | "facebook"
  | "twitter"
  | "copyLink";

export const CATALOG_SHARE_PLATFORM_ORDER: CatalogSharePlatform[] = [
  "linkedin",
  "whatsapp",
  "facebook",
  "twitter",
  "copyLink",
];

export const CATALOG_SHARE_PLATFORM_LABELS: Record<
  CatalogSharePlatform,
  string
> = {
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  twitter: "Twitter",
  copyLink: "Copy link",
};

/** Current page URL; empty during SSR. */
export function getSharePageUrl(): string {
  if (typeof window === "undefined") {
    return "";
  }
  return window.location.href;
}

export function getEnabledSharePlatforms(
  share?: ContactShare | null,
): CatalogSharePlatform[] {
  if (!share?.enabled) {
    return [];
  }
  const platforms = share.platforms;
  if (!platforms) {
    return [];
  }
  return CATALOG_SHARE_PLATFORM_ORDER.filter((key) => !!platforms[key]);
}

/** External share URL; empty for copyLink (handled in UI). */
export function getSharePlatformHref(
  platform: CatalogSharePlatform,
  url: string,
): string {
  if (!url || platform === "copyLink") {
    return "";
  }
  const encoded = encodeURIComponent(url);
  switch (platform) {
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${encoded}`;
    case "twitter":
      return `https://twitter.com/intent/tweet?url=${encoded}`;
    case "whatsapp":
      return `https://wa.me/?text=${encoded}`;
    default:
      return "";
  }
}
