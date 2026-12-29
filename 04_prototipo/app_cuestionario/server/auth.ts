import { createHmac, timingSafeEqual } from 'node:crypto'

const mac = (key: string, value: string) => createHmac('sha256', key).update(value).digest()

/** One per role. A cookie issued for a role is useless for the other: the role is part of the key. */
export function createAuth({ role, password, secret, hours }: { role: string; password: string; secret: string; hours: number }) {
  if (password.length < 12) throw new Error(`The ${role} password needs at least 12 characters.`)
  if (secret.length < 32) throw new Error('SESSION_SECRET needs at least 32 characters.')
  // The password is part of the key too, so changing it signs everybody out.
  const key = mac(secret, `${role}:${password}`).toString('hex')

  return {
    maxAge: hours * 3600,
    // Comparing digests keeps the lengths equal, as timingSafeEqual requires.
    checkPassword: (given: string) => timingSafeEqual(mac(key, given), mac(key, password)),
    issue(now = Date.now()): string {
      const expires = String(now + hours * 3_600_000)
      return `${expires}.${mac(key, expires).toString('hex')}`
    },
    verify(token: string | undefined, now = Date.now()): boolean {
      const [expires = '', signature = ''] = token?.split('.') ?? []
      const given = Buffer.from(signature, 'hex')
      const expected = mac(key, expires)
      return given.length === expected.length && timingSafeEqual(given, expected) && Number(expires) > now
    },
  }
}
