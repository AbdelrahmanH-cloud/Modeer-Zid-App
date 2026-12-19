const need = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`Missing ${k} in .env`)
  return v
}

export const env = {
  APP_URL: need('APP_URL'),
  PORT: Number(process.env.PORT ?? 3000),
  DATABASE_URL: need('DATABASE_URL'),
  ZID_CLIENT_ID: need('ZID_CLIENT_ID'),
  ZID_CLIENT_SECRET: need('ZID_CLIENT_SECRET'),
  WEBHOOK_USER: need('WEBHOOK_USER'),
  WEBHOOK_PASS: need('WEBHOOK_PASS'),
  ADMIN_KEY: need('ADMIN_KEY'),
  TEST_PHONE: need('TEST_PHONE'),
}
