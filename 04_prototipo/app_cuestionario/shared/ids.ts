// No 0/O, 1/I/L: people read these codes aloud.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

export function randomCode(length: number): string {
  let code = ''
  while (code.length < length) {
    const value = crypto.getRandomValues(new Uint8Array(1))[0]! & 31
    if (value < ALPHABET.length) code += ALPHABET[value]
  }
  return code
}

/** ENC-(year, month, day, hour, minute, second on the phone)-(4 random characters). */
export function surveyCode(date = new Date()): string {
  const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()]
  return `ENC-${parts.map((n) => String(n).padStart(2, '0')).join('')}-${randomCode(4)}`
}

export const isSurveyCode = (value: string) => new RegExp(`^ENC-\\d{14}-[${ALPHABET}]{4}$`).test(value)

/** crypto.randomUUID only exists on HTTPS or localhost; phone tests over the local network use plain HTTP. */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
