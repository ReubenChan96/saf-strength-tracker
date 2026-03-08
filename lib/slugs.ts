const CHARS = 'abcdefghijkmnpqrstuvwxyz23456789' // no ambiguous chars (0/O, 1/l/I)

export function generateSlug(length = 8): string {
  return Array.from({ length }, () =>
    CHARS[Math.floor(Math.random() * CHARS.length)]
  ).join('')
}
