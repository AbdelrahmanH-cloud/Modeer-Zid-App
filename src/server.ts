import Fastify from 'fastify'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import QRCode from 'qrcode'
import { db, getStore, initDb, saveStore } from './db.js'
import { env } from './env.js'
import { cartMessage } from './message.js'
import { sendText, startWhatsApp, wa } from './wa.js'
import { authorizeUrl, exchangeCode, subscribeWebhook, zidApi } from './zid.js'

const app = Fastify({ logger: true })
const states = new Set<string>() // shortcut: in memory, an install started before a restart must be retried

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const basic = `Basic ${Buffer.from(`${env.WEBHOOK_USER}:${env.WEBHOOK_PASS}`).toString('base64')}`
const html = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

app.get('/health', async () => ({ ok: true, whatsapp: wa.connected }))

// Zid "Application URL": the merchant lands here after clicking Activate.
app.get('/install', async (_req, reply) => {
  const state = randomUUID()
  states.add(state)
  return reply.redirect(authorizeUrl(state))
})

app.get<{ Querystring: { code?: string; state?: string } }>('/oauth/callback', async (req, reply) => {
  const { code, state } = req.query
  if (!code || !state || !states.delete(state)) return reply.code(400).send('Install link is invalid or expired. Start again from Zid.')
  const t = await exchangeCode(code)
  const auth = { authorization: t.authorization, manager: t.access_token }
  const { user } = await zidApi(auth, '/managers/account/profile')
  const storeId = String(user.store.id)
  await saveStore(storeId, t)
  await subscribeWebhook(auth, storeId, 'abandoned_cart.created')
  return reply.type('text/html').send(`<p>Modeer is connected to ${html(user.store.title)}.</p>`)
})

app.get('/webhooks/zid', async () => ({ ok: true })) // Zid checks the address with a GET when subscribing

app.post('/webhooks/zid', async (req, reply) => {
  if (!same(req.headers.authorization ?? '', basic)) return reply.code(401).send()
  const event = req.headers['webhook-event']
  if (event !== 'abandoned_cart.created') return { ignored: event }

  type Cart = { id: string | number; store_id: string | number }
  const body = req.body as Cart & { payload?: Cart }
  const cart = body.payload ?? body // shape for this event isn't documented; accept wrapped or top level
  const store = await getStore(String(cart.store_id))
  if (!store) {
    // shortcut: logs customer contact details, remove once the real payload shape is confirmed
    req.log.warn({ body: req.body, headers: { ...req.headers, authorization: undefined } }, 'webhook for unknown store')
    return reply.code(404).send({ error: 'unknown store' })
  }

  // Zid retries deliveries, so claim the cart once.
  const claim = await db.query('insert into cart_messages (cart_id, store_id, status) values ($1, $2, $3) on conflict do nothing', [String(cart.id), store.store_id, 'pending'])
  if (!claim.rowCount) return { duplicate: true }

  try {
    const { abandoned_cart } = await zidApi(store, `/managers/store/abandoned-carts/${cart.id}`)
    await sendText(env.TEST_PHONE, cartMessage(abandoned_cart))
    await db.query('update cart_messages set status = $2 where cart_id = $1', [String(cart.id), 'sent'])
  } catch (err) {
    req.log.error(err)
    await db.query('update cart_messages set status = $2, error = $3 where cart_id = $1', [String(cart.id), 'failed', String(err)])
  }
  return { ok: true }
})

app.get<{ Querystring: { key?: string } }>('/wa/qr', async (req, reply) => {
  if (!same(req.query.key ?? '', env.ADMIN_KEY)) return reply.code(401).send()
  reply.type('text/html')
  if (wa.connected) return '<p>WhatsApp is connected.</p>'
  if (!wa.qr) return '<p>Waiting for a QR code. Refresh in a few seconds.</p>'
  return `<meta http-equiv="refresh" content="15"><p>Scan with WhatsApp: Linked devices, Link a device.</p><img src="${await QRCode.toDataURL(wa.qr)}">`
})

await initDb()
await startWhatsApp()
await app.listen({ port: env.PORT, host: '0.0.0.0' })
