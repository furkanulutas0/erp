import { Container, getContainer } from '@cloudflare/containers'

interface Env {
  ASSETS: Fetcher
  BACKEND: DurableObjectNamespace<Backend>
  /** Doluysa /api bu adrese iletilir (harici backend); boşsa Cloudflare Container kullanılır. */
  BACKEND_URL: string
  BUTIK_CORS_ORIGINS: string
  BUTIK_JWT_SECRET: string
}

/** Spring Boot backend (backend/Dockerfile). Gömülü PostgreSQL ile çalışır: container uyuyunca veri sıfırlanır. */
export class Backend extends Container<Env> {
  defaultPort = 8080
  sleepAfter = '2h'

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.envVars = {
      BUTIK_JWT_SECRET: env.BUTIK_JWT_SECRET,
      BUTIK_CORS_ORIGINS: env.BUTIK_CORS_ORIGINS,
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname.startsWith('/api/')) {
      if (env.BACKEND_URL) {
        const target = new URL(url.pathname + url.search, env.BACKEND_URL)
        return fetch(new Request(target, request))
      }
      // Gömülü veritabanı nedeniyle tek bir örnek: tüm istekler aynı container'a gider.
      return getContainer(env.BACKEND, 'main').fetch(request)
    }

    return env.ASSETS.fetch(request)
  },
}
