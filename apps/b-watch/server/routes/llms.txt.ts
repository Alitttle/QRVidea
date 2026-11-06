import { resolveHostname } from "../utils/resolve-hostname";

function hasMarkdownH1(content: string) {
  return /^#\s+\S/m.test(content.trim());
}

function buildFallbackLlmsTxt(hostname: string) {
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

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");

  const hostname = resolveHostname(event);
  const apiDomain = process.env.NUXT_CLIENT_API_DOMAIN;

  if (apiDomain && hostname) {
    try {
      const response = (await $fetch(`${apiDomain}/vod/${hostname}/llms.txt`, {
        responseType: "text",
      })) as string;
      if (response?.trim() && hasMarkdownH1(response)) {
        return response;
      }
    } catch {
      // API 无 CNAME 配置或不可用时回退到默认 llms.txt
    }
  }

  return buildFallbackLlmsTxt(hostname);
});
