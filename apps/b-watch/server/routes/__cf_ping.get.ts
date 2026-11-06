/** Cloudflare Pages Function 探活：确认 SSR Worker 是否真正在跑 */
export default defineEventHandler(() => {
  return {
    ok: true,
    preset: 'cloudflare-pages',
    time: new Date().toISOString(),
  }
})
