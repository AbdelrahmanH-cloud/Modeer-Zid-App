import { env } from './env.js'

const OAUTH = 'https://oauth.zid.sa/oauth'
const API = 'https://api.zid.sa/v1'
const redirectUri = () => `${env.APP_URL}/oauth/callback`

export type ZidTokens = { authorization: string; access_token: string; refresh_token: string; expires_in: number }
type Auth = { authorization: string; manager: string }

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

export async function zidApi(auth: Auth, path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${auth.authorization}`,
      'X-Manager-Token': auth.manager,
      'Accept-Language': 'ar',
      'Content-Type': 'application/json',
    },
  })
  if (!res.ok) throw new Error(`Zid ${init.method ?? 'GET'} ${path} failed: ${res.status} ${await res.text()}`)
  return res.json()
}

export const subscribeWebhook = (auth: Auth, storeId: string, event: string) =>
  zidApi(auth, '/managers/webhooks', {
    method: 'POST',
    body: JSON.stringify({
      event,
      target_url: `${env.APP_URL}/webhooks/zid`,
      original_id: `modeer-${storeId}-${event}`,
      username: env.WEBHOOK_USER,
      password: env.WEBHOOK_PASS,
    }),
  })
