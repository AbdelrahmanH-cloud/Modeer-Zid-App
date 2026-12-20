import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys'

let sock: ReturnType<typeof makeWASocket> | undefined
export const wa = { qr: undefined as string | undefined, connected: false }

export async function startWhatsApp() {
  // shortcut: one number, session saved in WA_AUTH_DIR (a volume on Railway); move to one session per store in the DB for multi-merchant
  const { state, saveCreds } = await useMultiFileAuthState(process.env.WA_AUTH_DIR ?? 'wa-auth')
  sock = makeWASocket({ auth: state })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', ({ connection, qr, lastDisconnect }) => {
    if (qr) wa.qr = qr
    if (connection === 'open') Object.assign(wa, { connected: true, qr: undefined })
    if (connection === 'close') {
      wa.connected = false
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode
      if (code === DisconnectReason.loggedOut) console.error('WhatsApp logged out: delete the wa-auth folder and scan again')
      else setTimeout(startWhatsApp, 5000) // wait so a network outage doesn't become a tight reconnect loop
    }
  })
}

// Sends the text as the image caption; falls back to text only if the image can't be sent.
export async function sendMessage(phone: string, text: string, imageUrl?: string) {
  if (!sock || !wa.connected) throw new Error('WhatsApp not connected')
  const jid = `${phone.replace(/\D/g, '')}@s.whatsapp.net`
  if (imageUrl) {
    try {
      await sock.sendMessage(jid, { image: { url: imageUrl }, caption: text })
      return
    } catch (err) {
      console.warn('Image send failed, sending text only:', err)
    }
  }
  await sock.sendMessage(jid, { text })
}
