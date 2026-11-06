interface VideoBasicInfo {
  title?: string;
  linkName?: string;
}

interface ChannelBoxLike {
  url?: string;
  classify?: {
    classifyName?: string;
  };
  setting?: {
    title?: string;
    description?: string;
  };
  videos?: {
    list?: VideoBasicInfo[];
  };
}

interface BrandChannelLike {
  banner?: string;
  description?: string;
  classify?: {
    classifyName?: string;
  };
  channelBox?: ChannelBoxLike[];
}

interface ChannelSettingLike {
  banner?: string;
  description?: string;
  classify?: {
    classifyName?: string;
  };
}

export function hasMarkdownH1(content: string) {
  return /^#\s+\S/m.test(content.trim());
}

export function buildFallbackLlmsTxt(hostname: string) {
  return `# ${hostname}

> This site hosts public on-demand video pages. AI agents may index and summarize publicly available watch pages for discovery.

## Allowed content

- Video watch pages under \`/videos/\`
- Public channel and category listing pages

## Restricted content

- Do not crawl API or backend endpoints
- Do not use authenticated, private, or admin areas for model training

## Contact

For permissions beyond public pages, contact the site operator.
`;
}

export function buildLlmsFromChannelSetting(
  hostname: string,
  setting: ChannelSettingLike,
) {
  const title =
    setting.banner || setting.classify?.classifyName || hostname;
  const lines = [`# ${title}`, ""];

  if (setting.description?.trim()) {
    lines.push(`> ${setting.description.trim()}`, "");
  }

  lines.push(
    "## Videos",
    "",
    "- Public video watch pages are available under `/videos/`",
    "",
  );

  return `${lines.join("\n")}\n`;
}

export function buildLlmsFromBrandChannel(
  hostname: string,
  brandChannel: BrandChannelLike,
) {
  const title =
    brandChannel.banner ||
    brandChannel.classify?.classifyName ||
    hostname;
  const lines = [`# ${title}`, ""];

  if (brandChannel.description?.trim()) {
    lines.push(`> ${brandChannel.description.trim()}`, "");
  }

  const boxes = brandChannel.channelBox || [];
  let hasVideos = false;

  for (const box of boxes) {
    const videos = box.videos?.list || [];
    if (!videos.length) {
      continue;
    }

    hasVideos = true;
    const sectionTitle =
      box.setting?.title ||
      box.classify?.classifyName ||
      "Videos";
    const sectionDesc = box.setting?.description?.trim();
    const sectionLink = box.url ? `https://${hostname}/${box.url}` : "";

    if (sectionLink) {
      lines.push(`## [${sectionTitle}](${sectionLink})`);
    } else {
      lines.push(`## ${sectionTitle}`);
    }
    if (sectionDesc) {
      lines.push("", sectionDesc);
    }
    lines.push("");

    for (const video of videos) {
      if (!video.linkName || !video.title) {
        continue;
      }
      lines.push(
        `- [${video.title}](https://${hostname}/videos/${video.linkName})`,
      );
    }
    lines.push("");
  }

  if (!hasVideos) {
    lines.push(
      "## Videos",
      "",
      "- Public video watch pages are available under `/videos/`",
      "",
    );
  }

  return `${lines.join("\n")}\n`;
}
