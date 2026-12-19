import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cartMessage } from './message.js'

test('uses first name, lists products, ends with cart link', () => {
  const msg = cartMessage({ customer_name: 'Sara Ali', url: 'https://s.zid.store/c/1', products: [{ name: 'عطر' }, { name: 'كريم' }] })
  assert.match(msg, /^مرحبا Sara/)
  assert.match(msg, /• عطر\n• كريم/)
  assert.match(msg, /https:\/\/s\.zid\.store\/c\/1$/)
})

test('falls back when name and products are missing', () => {
  const msg = cartMessage({ customer_name: null, url: 'https://x' })
  assert.match(msg, /^مرحبا عميلنا العزيز/)
  assert.doesNotMatch(msg, /•/)
})
