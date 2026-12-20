type Product = {
  name: string
  price: number
  price_string?: string
  quantity?: number
  images?: { origin?: string; thumbs?: { large?: string } }[]
}
type Cart = { customer_name?: string | null; url: string; cart_total_string?: string; products?: Product[] }

// Test copy for now; real copies come from the copy library later.
export function cartMessage(cart: Cart) {
  const firstName = cart.customer_name?.trim().split(/\s+/)[0] || 'عميلنا العزيز'
  const items = (cart.products ?? [])
    .map((p) => `• ${p.name}${(p.quantity ?? 1) > 1 ? ` ×${p.quantity}` : ''}${p.price_string ? `: ${p.price_string}` : ''}`)
    .join('\n')
  return [
    `مرحبا ${firstName}`,
    'تركت هذه المنتجات في سلتك:',
    items,
    cart.cart_total_string && `المجموع: ${cart.cart_total_string}`,
    `أكمل طلبك من هنا: ${cart.url}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

// Photo of the most expensive product, product only (no price on the image).
export function cartImage(cart: Cart) {
  const top = [...(cart.products ?? [])].sort((a, b) => b.price - a.price)[0]
  const img = top?.images?.[0]
  return img?.thumbs?.large || img?.origin || undefined
}
