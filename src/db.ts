import pg from 'pg'
import { env } from './env.js'

export const db = new pg.Pool({ connectionString: env.DATABASE_URL })

export type Store = { store_id: string; authorization: string; manager: string }

export async function initDb() {
  // shortcut: tokens stored in plain text, encrypt at rest before the first real merchant
  await db.query(`
    create table if not exists stores (
      store_id text primary key,
      authorization_token text not null,
      manager_token text not null,
      refresh_token text not null,
      expires_at timestamptz not null,
      updated_at timestamptz not null default now()
    );
    alter table stores add column if not exists store_uuid text unique;
    create table if not exists cart_messages (
      cart_id text primary key,
      store_id text not null,
      status text not null,
      error text,
      created_at timestamptz not null default now()
    );`)
}

export async function saveStore(storeId: string, storeUuid: string, t: { authorization: string; access_token: string; refresh_token: string; expires_in: number }) {
  await db.query(
    `insert into stores (store_id, store_uuid, authorization_token, manager_token, refresh_token, expires_at)
     values ($1, $6, $2, $3, $4, now() + make_interval(secs => $5))
     on conflict (store_id) do update set store_uuid = $6, authorization_token = $2, manager_token = $3,
       refresh_token = $4, expires_at = now() + make_interval(secs => $5), updated_at = now()`,
    [storeId, t.authorization, t.access_token, t.refresh_token, t.expires_in, storeUuid],
  )
}

// Webhooks identify the store by its UUID, not its number.
export async function getStoreByUuid(storeUuid: string): Promise<Store | undefined> {
  const { rows } = await db.query(
    'select store_id, authorization_token as authorization, manager_token as manager from stores where store_uuid = $1',
    [storeUuid],
  )
  return rows[0]
}
