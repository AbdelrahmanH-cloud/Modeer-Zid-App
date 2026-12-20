import assert from 'node:assert/strict'
import { test } from 'node:test'
import { feedXml, type Product } from './feed.js'

const base: Product = {
  id: 'p1',
  sku: 'S1',
  name: { ar: 'كاميرا', en: 'Camera' },
  description: { ar: '<p>وصف &amp; تفاصيل</p>', en: '' },
  price: 100,
  sale_price: 80,
  currency: 'SAR',
  quantity: 0,
  is_infinite: false,
  html_url: 'https://s.zid.store/products/1',
  images: [{ image: { full_size: 'https://img/1' } }, { image: { large: 'https://img/2' } }],
}

test('maps a product to Google fields', () => {
  const xml = feedXml([base], 'ar', 'Store', 'https://s.zid.store')
  for (const part of [
    '<g:id>p1</g:id>',
    '<g:title>كاميرا</g:title>',
    '<g:price>100.00 SAR</g:price>',
    '<g:sale_price>80.00 SAR</g:sale_price>',
    '<g:availability>out_of_stock</g:availability>',
    '<g:image_link>https://img/1</g:image_link>',
    '<g:additional_image_link>https://img/2</g:additional_image_link>',
    '<g:brand>Store</g:brand>',
    '<g:identifier_exists>no</g:identifier_exists>',
    '<g:mpn>S1</g:mpn>',
  ]) assert.ok(xml.includes(part), part)
  const link = 'https://s.zid.store/products/%D9%83%D8%A7%D9%85'
  assert.ok(feedXml([{ ...base, html_url: 'https://s.zid.store/products/كام' }], 'ar', 'S', 'x').includes(`<g:link>${link}</g:link>`))
  assert.ok(feedXml([{ ...base, html_url: link }], 'ar', 'S', 'x').includes(`<g:link>${link}</g:link>`)) // not double-encoded
  assert.match(xml, /<g:description>وصف &#38; تفاصيل<\/g:description>/) // HTML stripped, text escaped
})

test('English falls back to Arabic, barcode becomes gtin, no sale when not lower', () => {
  const xml = feedXml([{ ...base, barcode: '6281000000001', sale_price: 100, is_infinite: true }], 'en', 'Store', 'x')
  assert.ok(xml.includes('<g:title>Camera</g:title>'))
  assert.ok(xml.includes('<g:description>وصف &#38; تفاصيل</g:description>'))
  assert.ok(xml.includes('<g:gtin>6281000000001</g:gtin>'))
  assert.ok(xml.includes('<g:availability>in_stock</g:availability>'))
  assert.ok(!xml.includes('sale_price') && !xml.includes('mpn'))
})

test('skips drafts and unpublished products', () => {
  const xml = feedXml([{ ...base, is_draft: true }, { ...base, id: 'p2', is_published: false }], 'ar', 'S', 'x')
  assert.ok(!xml.includes('<item>'))
})

test('splits variants into grouped items with color and size, parent images as fallback, skips zero price', () => {
  const parent: Product = {
    ...base,
    id: 'tee',
    name: 'Tshirt',
    price: 0,
    variants: [
      // Shapes as the live Zid API returns them
      { id: 'v1', name: { ar: 'Tshirt - لون احمر - لارج' }, price: 50, quantity: 3, attributes: [{ slug: 'color', value: { ar: 'احمر' } }, { slug: 'size', value: { ar: 'لارج' } }] },
      { id: 'v2', name: 'Tshirt - free', price: 0, quantity: 3 },
    ],
  }
  const xml = feedXml([parent], 'ar', 'S', 'x')
  assert.equal(xml.match(/<item>/g)?.length, 1)
  for (const part of ['<g:id>v1</g:id>', '<g:item_group_id>tee</g:item_group_id>', '<g:title>Tshirt - لون احمر - لارج</g:title>', '<g:color>احمر</g:color>', '<g:size>لارج</g:size>', '<g:image_link>https://img/1</g:image_link>', '<g:price>50.00 SAR</g:price>'])
    assert.ok(xml.includes(part), part)
})
