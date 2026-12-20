import Fastify from 'fastify'
import { randomBytes, randomUUID } from 'node:crypto'
import { initDb, saveStore, storeByToken } from './db.js'
import { env } from './env.js'
import { feedXml, type Lang } from './feed.js'
import { allProducts, authorizeUrl, exchangeCode, zidApi } from './zid.js'

const app = Fastify({ logger: true })
const states = new Set<string>() // shortcut: in memory, an install started before a restart must be retried
const cache = new Map<string, { xml: string; at: number }>() // shortcut: in memory, lost on restart (then rebuilt on the next fetch)
const CACHE_MS = 60 * 60 * 1000
const html = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

app.get('/health', async () => ({ ok: true }))

app.get('/install', async (_req, reply) => {
  const state = randomUUID()
  states.add(state)
  return reply.redirect(authorizeUrl(state))
})

app.get<{ Querystring: { code?: string; state?: string } }>('/oauth/callback', async (req, reply) => {
  const { code, state } = req.query
  if (!code || !state || !states.delete(state)) return reply.code(400).send('رابط التثبيت غير صالح أو منتهي. ابدأ من جديد من زد.')
  const t = await exchangeCode(code)
  const { user } = await zidApi({ authorization: t.authorization, manager: t.access_token }, '/managers/account/profile')
  const s = user.store
  const token = await saveStore({ id: String(s.id), name: s.title, url: s.url }, t, randomBytes(24).toString('hex'))
  const link = (lang: Lang) => `${env.APP_URL}/feed/${token}/${lang}.xml`
  return reply.type('text/html').send(`<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><body style="font-family:sans-serif;max-width:640px;margin:40px auto;line-height:1.7">
<h2>تم ربط ${html(s.title)}</h2>
<p>انسخ رابط الملف وأضفه في Google Merchant Center: المنتجات ← مصادر البيانات ← إضافة ملف من رابط.</p>
<p>العربية: <code>${link('ar')}</code></p>
<p>الإنجليزية: <code>${link('en')}</code></p>
</body></html>`)
})

app.get<{ Params: { token: string; lang: string } }>('/feed/:token/:lang', async (req, reply) => {
  const lang = req.params.lang.replace(/\.xml$/, '') as Lang
  if (lang !== 'ar' && lang !== 'en') return reply.code(404).send()
  const store = await storeByToken(req.params.token)
  if (!store) return reply.code(404).send()
  const key = `${store.feed_token}:${lang}`
  let hit = cache.get(key)
  if (!hit || Date.now() - hit.at > CACHE_MS) {
    const products = await allProducts({ storeId: store.store_id, authorization: store.authorization, manager: store.manager })
    hit = { xml: feedXml(products, lang, store.store_name, store.store_url), at: Date.now() }
    cache.set(key, hit)
  }
  return reply.type('application/xml; charset=utf-8').send(hit.xml)
})

// shortcut: temporary test of setting variant prices through the API (Zid dashboard saves them as 0); remove with the write scope
app.get<{ Params: { token: string } }>('/feed/:token/test-prices', async (req, reply) => {
  const store = await storeByToken(req.params.token)
  if (!store) return reply.code(404).send()
  const auth = { storeId: store.store_id, authorization: store.authorization, manager: store.manager }
  const parent = (await allProducts(auth)).find((p) => p.variants?.length)
  if (!parent) return { error: 'no product with variants' }
  try {
    const r = await zidApi(auth, `/products/${parent.id}/variants/`, {
      method: 'POST',
      body: JSON.stringify({ variants: parent.variants!.map((v) => ({ id: v.id, price: 50 })) }),
    })
    return { sent: parent.variants!.length, saved: r.variants?.map((v: { id: string; price: number }) => ({ id: v.id, price: v.price })) }
  } catch (e) {
    return { error: String(e) }
  }
})

await initDb()
await app.listen({ host: '0.0.0.0', port: env.PORT })
