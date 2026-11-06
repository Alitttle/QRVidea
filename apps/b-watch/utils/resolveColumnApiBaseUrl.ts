type PublicRuntimeConfig = {
  apiBaseUrl?: string
}

function readClientPublicConfig(): PublicRuntimeConfig | undefined {
  const nuxtApp = tryUseNuxtApp()
  const payloadPublic = nuxtApp?.payload?.config?.public as PublicRuntimeConfig | undefined
  if (payloadPublic?.apiBaseUrl) {
    return payloadPublic
  }

  if (import.meta.client && typeof window !== 'undefined') {
    const nuxtPayload = (window as Window & { __NUXT__?: { config?: { public?: PublicRuntimeConfig } } }).__NUXT__
    if (nuxtPayload?.config?.public?.apiBaseUrl) {
      return nuxtPayload.config.public
    }
  }

  return undefined
}

/** 专栏观看端 API 根地址：SSR 走 serviceApiDomain，客户端走 public.apiBaseUrl（均指向 API 服务端） */
export function resolveColumnApiBaseUrl(): string {
  if (import.meta.server) {
    const config = useRuntimeConfig()
    return String(config.serviceApiDomain || config.public.apiBaseUrl || '')
  }

  const clientPublic = readClientPublicConfig()
  if (clientPublic?.apiBaseUrl) {
    return String(clientPublic.apiBaseUrl)
  }

  const config = useRuntimeConfig()
  return String(config.public.apiBaseUrl || '')
}
