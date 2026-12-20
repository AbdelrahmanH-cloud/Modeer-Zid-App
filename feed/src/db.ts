import pg from 'pg'
import { env } from './env.js'
import type { ZidTokens } from './zid.js'

export const db = new pg.Pool({ connectionString: env.DATABASE_URL })

export type FeedStore = { store_id: string; store_name: string; store_url: string; authorization: string; manager: string; feed_token: string }

export async function initDb() {
  // shortcut: tokens stored in plain text, encrypt at rest before the first real merchant
  await db.query(`
    create table if not exists feed_stores (
      store_id text primary key,
      store_name text not null,
      store_url text not null,
      authorization_token text not null,
      manager_token text not null,
      refresh_token text not null,
      expires_at timestamptz not null,
      feed_token text not null unique,
      updated_at timestamptz not null default now()
    );`)
}

// Reinstalling keeps the same feed token, so the link already pasted in Merchant Center keeps working.
export async function saveStore(s: { id: string; name: string; url: string }, t: ZidTokens, feedToken: string): Promise<string> {
  const { rows } = await db.query(
    `insert into feed_stores (store_id, store_name, store_url, authorization_token, manager_token, refresh_token, expires_at, feed_token)
     values ($1, $2, $3, $4, $5, $6, now() + make_interval(secs => $7), $8)
     on conflict (store_id) do update set store_name = $2, store_url = $3, authorization_token = $4, manager_token = $5,
       refresh_token = $6, expires_at = now() + make_interval(secs => $7), updated_at = now()
     returning feed_token`,
    [s.id, s.name, s.url, t.authorization, t.access_token, t.refresh_token, t.expires_in, feedToken],
  )
  return rows[0].feed_token
}

export async function storeByToken(token: string): Promise<FeedStore | undefined> {
  const { rows } = await db.query(
    `select store_id, store_name, store_url, authorization_token as authorization, manager_token as manager, feed_token
     from feed_stores where feed_token = $1`,
    [token],
  )
  return rows[0]
}
