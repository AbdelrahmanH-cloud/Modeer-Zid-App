type I18n = { ar?: string; en?: string } | string | null | undefined
export type Product = {
  id: string
  sku?: string | null
  barcode?: string | null
  name: I18n
  description?: I18n
  short_description?: I18n
  price: number
  sale_price?: number | null
  currency: string
  quantity?: number | null
  is_infinite?: boolean
  is_published?: boolean
  is_draft?: boolean
  html_url: string
  brand?: { name?: I18n } | null
  categories?: { name?: I18n }[]
  images?: { image?: { full_size?: string; large?: string } }[]
}
export type Lang = 'ar' | 'en'

const pick = (v: I18n, lang: Lang) => (typeof v === 'string' ? v : (v?.[lang] || v?.[lang === 'ar' ? 'en' : 'ar'] || '')).trim()
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }
const text = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).replace(/\s+/g, ' ').trim()
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const tag = (k: string, v: string | undefined) => (v ? `<g:${k}>${esc(v)}</g:${k}>` : '')
const money = (n: number, cur: string) => `${n.toFixed(2)} ${cur}`
// Zid returns Arabic slugs unencoded; Google expects a percent-encoded URL. decode first so already-encoded links aren't encoded twice.
const url = (u: string) => encodeURI(decodeURI(u))

// shortcut: a product with variants becomes one item from the parent's fields; split per variant once the real variant payload is seen on a dev store
export function feedItem(p: Product, lang: Lang, storeName: string) {
  const title = pick(p.name, lang)
  const images = (p.images ?? []).map((i) => i.image?.full_size || i.image?.large).filter((u): u is string => !!u)
  const onSale = p.sale_price != null && p.sale_price < p.price
  return [
    '<item>',
    tag('id', p.id),
    tag('title', title.slice(0, 150)),
    tag('description', (text(pick(p.description, lang)) || text(pick(p.short_description, lang)) || title).slice(0, 5000)),
    tag('link', url(p.html_url)),
    tag('image_link', images[0]),
    ...images.slice(1, 11).map((u) => tag('additional_image_link', u)),
    tag('availability', p.is_infinite || (p.quantity ?? 0) > 0 ? 'in_stock' : 'out_of_stock'),
    tag('price', money(p.price, p.currency)),
    onSale ? tag('sale_price', money(p.sale_price!, p.currency)) : '',
    tag('brand', pick(p.brand?.name, lang) || storeName),
    p.barcode ? tag('gtin', p.barcode) : tag('identifier_exists', 'no'),
    tag('mpn', p.barcode ? undefined : p.sku ?? undefined),
    tag('product_type', pick(p.categories?.[0]?.name, lang)),
    tag('condition', 'new'),
    '</item>',
  ].join('')
}

export function feedXml(products: Product[], lang: Lang, storeName: string, storeUrl: string) {
  const items = products.filter((p) => p.is_published !== false && !p.is_draft && p.html_url).map((p) => feedItem(p, lang, storeName))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(storeName)}</title><link>${esc(storeUrl)}</link><description>${esc(storeName)}</description>${items.join('\n')}</channel></rss>`
}
