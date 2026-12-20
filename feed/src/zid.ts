import { env } from './env.js'
import type { Product } from './feed.js'

const OAUTH = 'https://oauth.zid.sa/oauth'
const API = 'https://api.zid.sa/v1'
const redirectUri = () => `${env.APP_URL}/oauth/callback`

export type ZidTokens = { authorization: string; access_token: string; refresh_token: string; expires_in: number }
export type Auth = { storeId: string; authorization: string; manager: string }

export const authorizeUrl = (state: string) =>
  `${OAUTH}/authorize?${new URLSearchParams({ client_id: env.ZID_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code', state })}`

export async function exchangeCode(code: string): Promise<ZidTokens> {
  const res = await fetch(`${OAUTH}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.ZID_CLIENT_ID,
      client_secret: env.ZID_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      code,
    }),
  })
  if (!res.ok) throw new Error(`Zid token exchange failed: ${res.status} ${await res.text()}`)
  return res.json()
}

export async function zidApi(auth: Omit<Auth, 'storeId'> & { storeId?: string }, path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth.authorization}`,
      'X-Manager-Token': auth.manager,
      'Access-Token': auth.manager,
      ...(auth.storeId && { 'Store-Id': auth.storeId }),
      Role: 'Manager',
      'Accept-Language': 'all-languages',
    },
  })
  if (!res.ok) throw new Error(`Zid ${init.method ?? 'GET'} ${path} failed: ${res.status} ${await res.text()}`)
  return res.json()
}

// shortcut: pages one after another; a store with thousands of products may need a stored copy refreshed in the background
export async function allProducts(auth: Auth) {
  const out: Product[] = []
  for (let page = 1; ; page++) {
    const r = await zidApi(auth, `/products/?page=${page}&page_size=100&extended=true&ordering=created_at`)
    out.push(...r.results)
    if (!r.next || r.results.length === 0) return out
  }
}
