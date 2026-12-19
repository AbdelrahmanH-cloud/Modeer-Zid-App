# Modeer (مدير)

WhatsApp journeys for Zid stores. Milestone 1: install on a dev store, receive `abandoned_cart.created`, send one WhatsApp message to `TEST_PHONE`.

## Run on Windows

1. `npm install`
2. Copy `.env.example` to `.env` and fill every value.
3. Start ngrok on your dev domain: `ngrok http 3000` (put the https address in `APP_URL`).
4. `npm run dev`
5. Open `APP_URL/wa/qr?key=ADMIN_KEY` and scan with the test phone (WhatsApp, Linked devices).
6. In the Zid Partner Dashboard set the app URL to `APP_URL/install` and the redirect URL to `APP_URL/oauth/callback`, then install the app on the dev store.
7. Leave a cart on the dev store with a logged-in customer and wait about 10 minutes.

## Routes

| Route | Purpose |
|---|---|
| `GET /install` | Zid app URL; starts OAuth |
| `GET /oauth/callback` | Saves tokens, subscribes the webhook |
| `POST /webhooks/zid` | Basic-auth protected; handles `abandoned_cart.created` |
| `GET /wa/qr?key=` | QR to link the WhatsApp number |
| `GET /health` | Server and WhatsApp status |

## Checks

`npm test` and `npm run typecheck`
