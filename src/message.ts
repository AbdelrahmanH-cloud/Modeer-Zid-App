type Cart = { customer_name?: string | null; url: string; products?: { name: string }[] }

// Test copy for milestone 1 only; real copies come from the copy library later.
export function cartMessage(cart: Cart) {
  const firstName = cart.customer_name?.trim().split(/\s+/)[0] || 'عميلنا العزيز'
  const items = (cart.products ?? []).map((p) => `• ${p.name}`).join('\n')
  return [`مرحبا ${firstName}`, 'تركت هذه المنتجات في سلتك:', items, `أكمل طلبك من هنا: ${cart.url}`]
    .filter(Boolean)
    .join('\n\n')
}
