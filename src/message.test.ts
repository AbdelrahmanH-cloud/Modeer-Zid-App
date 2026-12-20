import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cartImage, cartMessage } from './message.js'

const cart = {
  customer_name: 'Sara Ali',
  url: 'https://s.zid.store/c/1',
  cart_total_string: '150.00 ر.س',
  products: [
    { name: 'عطر', price: 100, price_string: '100.00 ر.س', images: [{ origin: 'https://img/o1', thumbs: { large: 'https://img/l1' } }] },
    { name: 'كريم', price: 25, price_string: '25.00 ر.س', quantity: 2, images: [{ origin: 'https://img/o2' }] },
  ],
}

test('message has first name, prices, quantity, total and cart link', () => {
  const msg = cartMessage(cart)
  assert.match(msg, /^مرحبا Sara/)
  assert.match(msg, /• عطر: 100\.00 ر\.س\n• كريم ×2: 25\.00 ر\.س/)
  assert.match(msg, /المجموع: 150\.00 ر\.س/)
  assert.match(msg, /https:\/\/s\.zid\.store\/c\/1$/)
})

test('falls back when name, prices and products are missing', () => {
  const msg = cartMessage({ customer_name: null, url: 'https://x' })
  assert.match(msg, /^مرحبا عميلنا العزيز/)
  assert.doesNotMatch(msg, /•|المجموع/)
})

test('image is the most expensive product, large thumb first', () => {
  assert.equal(cartImage(cart), 'https://img/l1')
  assert.equal(cartImage({ url: 'x', products: [{ name: 'a', price: 1 }] }), undefined)
})
