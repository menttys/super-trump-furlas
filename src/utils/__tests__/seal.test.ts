import { describe, expect, it } from '@jest/globals'

import { createSalt, sealOf, sha256 } from '../seal'

describe('sha256', () => {
  it('matches the published test vectors', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    )
  })

  it('hashes non-ASCII text as UTF-8', () => {
    expect(sha256('Sofía')).toHaveLength(64)
    expect(sha256('Sofía')).not.toBe(sha256('Sofia'))
  })
})

describe('sealOf / createSalt', () => {
  it('binds the card to the salt', () => {
    expect(sealOf('card-1', 'aa')).toBe(sha256('card-1aa'))
    expect(sealOf('card-1', 'aa')).not.toBe(sealOf('card-1', 'ab'))
  })

  it('makes a fresh 32 character salt', () => {
    const salt = createSalt()
    expect(salt).toMatch(/^[0-9a-f]{32}$/)
    expect(createSalt()).not.toBe(salt)
  })
})
