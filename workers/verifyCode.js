const sodium = require('sodium-universal')
const b4a = require('b4a')

// Crockford base32: no I, L, O or U, so a code read aloud is hard to mishear
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CONTEXT = 'super-trump-furlas/verify-code/v1'

const toHex = (key) => (typeof key === 'string' ? key.toLowerCase() : b4a.toString(key, 'hex'))

// Both devices hash the two writer keys in sorted order, so each side gets the same code
// whichever key it calls its own. 30 bits become 6 base32 characters, shown as `4F7 · K2Q`
function deriveCode(keyA, keyB) {
  const [first, second] = [toHex(keyA), toHex(keyB)].sort()
  const digest = b4a.alloc(32)
  sodium.crypto_generichash(
    digest,
    b4a.concat([b4a.from(CONTEXT), b4a.from(first, 'hex'), b4a.from(second, 'hex')])
  )
  const bits = ((digest[0] << 24) | (digest[1] << 16) | (digest[2] << 8) | digest[3]) >>> 2
  let chars = ''
  for (let shift = 25; shift >= 0; shift -= 5) chars += ALPHABET[(bits >>> shift) & 31]
  return `${chars.slice(0, 3)} · ${chars.slice(3)}`
}

module.exports = { deriveCode }
