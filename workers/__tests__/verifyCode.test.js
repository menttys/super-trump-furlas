const { describe, expect, it, jest } = require('@jest/globals')
const b4a = require('b4a')

// The native libsodium addon cannot load under jest, so a sha256 stands in for the hash
jest.mock('sodium-universal', () => ({
  crypto_generichash: (out, input) =>
    require('crypto').createHash('sha256').update(input).digest().copy(out)
}))

const { deriveCode } = require('../verifyCode')

const host = b4a.alloc(32, 1)
const guest = b4a.alloc(32, 2)
const other = b4a.alloc(32, 3)

describe('deriveCode', () => {
  it('formats six base32 characters as `XXX · XXX`', () => {
    expect(deriveCode(host, guest)).toMatch(/^[0-9A-HJKMNP-TV-Z]{3} · [0-9A-HJKMNP-TV-Z]{3}$/)
  })

  it('is the same on both devices whichever key each calls its own', () => {
    expect(deriveCode(host, guest)).toBe(deriveCode(guest, host))
  })

  it('accepts hex strings and buffers alike', () => {
    expect(deriveCode(b4a.toString(host, 'hex'), b4a.toString(guest, 'hex'))).toBe(
      deriveCode(host, guest)
    )
  })

  it('differs when a key is swapped for another', () => {
    expect(deriveCode(host, guest)).not.toBe(deriveCode(host, other))
  })
})
