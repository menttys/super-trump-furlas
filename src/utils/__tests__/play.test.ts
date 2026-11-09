import { describe, expect, it } from '@jest/globals'

import type { WorkerGame } from '@/hooks/useWorker'

import { secretKey, toPlayState } from '../play'
import { sealOf } from '../seal'

const entry = (key: string, value: object) => ({
  key,
  value: JSON.stringify(value),
  hasFile: false
})

const stats = [
  { id: 'pace', name: 'Pace', lowerWins: false },
  { id: 'weight', name: 'Weight', lowerWins: true }
]

const card = (id: string, author: string, pace: number, weight: number, overall: number) =>
  entry(`card:${id}`, {
    id,
    name: id,
    points: overall,
    values: { pace, weight },
    overall,
    author
  })

// Host `h` and guest `g` each add five cards; ids sort a..j so the deal is stable
const cards = [
  ...['a', 'b', 'c', 'd', 'e'].map((id, i) => card(id, 'h', 50 + i, 70 - i, 60 + i)),
  ...['f', 'g', 'h', 'i', 'j'].map((id, i) => card(id, 'g', 40 + i, 60 - i, 55 + i))
]

const game = (writerKey: string, extra: ReturnType<typeof entry>[] = []): WorkerGame => ({
  id: 'game-1',
  writerKey,
  hostKey: 'h',
  writable: true,
  compromised: false,
  players: [],
  entries: [
    entry('game', { name: 'Derby', host: 'Host', hostWriterKey: 'h', stats }),
    ...cards,
    ...extra
  ]
})

const hostHand = (writerKey: string) => toPlayState(game(writerKey)).hand

describe('toPlayState with stats', () => {
  it('has the host lead odd rounds and the guest even rounds', () => {
    expect(toPlayState(game('h')).leader).toBe('me')
    expect(toPlayState(game('g')).leader).toBe('opponent')

    const round2 = [entry('lead:1', { statId: 'pace' })]
    const picks = [
      entry('pick:1:h', { cardId: hostHand('h')[0].id }),
      entry('pick:1:g', { cardId: hostHand('g')[0].id })
    ]
    expect(toPlayState(game('h', [...round2, ...picks])).leader).toBe('opponent')
  })

  it('exposes the stat the leader chose', () => {
    const state = toPlayState(game('g', [entry('lead:1', { statId: 'weight' })]))
    expect(state.stat).toMatchObject({ id: 'weight', lowerWins: true, abbr: 'WEI' })
    expect(toPlayState(game('g')).stat).toBeNull()
  })

  it('scores the chosen stat, honouring lower wins', () => {
    const mine = hostHand('h')[0]
    const theirs = hostHand('g')[0]
    const play = (statId: string) =>
      toPlayState(
        game('h', [
          entry('lead:1', { statId }),
          entry('pick:1:h', { cardId: mine.id }),
          entry('pick:1:g', { cardId: theirs.id })
        ])
      ).results[0]

    const pace = play('pace')
    const weight = play('weight')
    expect(pace.myValue).toBe(mine.values!.pace)
    expect(pace.outcome).toBe(mine.values!.pace > theirs.values!.pace ? 'win' : 'loss')
    expect(weight.outcome).toBe(mine.values!.weight < theirs.values!.weight ? 'win' : 'loss')
    expect(pace.leader).toBe('me')
  })

  it('falls back to Overall for an unknown stat', () => {
    const [mine, theirs] = [hostHand('h')[0], hostHand('g')[0]]
    const result = toPlayState(
      game('h', [
        entry('lead:1', { statId: 'bogus' }),
        entry('pick:1:h', { cardId: mine.id }),
        entry('pick:1:g', { cardId: theirs.id })
      ])
    ).results[0]
    expect(result.stat?.id).toBe('overall')
    expect(result.myValue).toBe(mine.overall)
  })
})

describe('sealed picks', () => {
  const mine = () => hostHand('h')[0]
  const theirs = () => hostHand('g')[0]
  const sealed = (cardId: string, salt: string) => ({ seal: sealOf(cardId, salt) })
  const base = (extra: ReturnType<typeof entry>[] = []) => [
    entry('lead:1', { statId: 'pace' }),
    entry('pick:1:h', sealed(mine().id, 's1')),
    entry('pick:1:g', sealed(theirs().id, 's2')),
    ...extra
  ]

  it('keeps the round open until both cards are revealed', () => {
    const state = toPlayState(game('h', base()))
    expect(state.results).toHaveLength(0)
    expect(state.locked).toBe(true)
    expect(state.revealDue).toBe(true)

    const half = toPlayState(
      game('h', base([entry('reveal:1:h', { cardId: mine().id, salt: 's1' })]))
    )
    expect(half.revealDue).toBe(false)
    expect(half.results).toHaveLength(0)
  })

  it('scores once both reveals match their seals', () => {
    const state = toPlayState(
      game(
        'h',
        base([
          entry('reveal:1:h', { cardId: mine().id, salt: 's1' }),
          entry('reveal:1:g', { cardId: theirs().id, salt: 's2' })
        ])
      )
    )
    expect(state.results).toHaveLength(1)
    expect(state.results[0].tampered).toBeUndefined()
    expect(state.round).toBe(2)
  })

  it('flags a reveal that does not match its seal and scores nothing', () => {
    const state = toPlayState(
      game(
        'h',
        base([
          entry('reveal:1:h', { cardId: mine().id, salt: 's1' }),
          entry('reveal:1:g', { cardId: hostHand('g')[1].id, salt: 's2' })
        ])
      )
    )
    expect(state.results[0]).toMatchObject({ tampered: 'opponent', outcome: 'draw' })
    expect(state.myScore + state.opponentScore).toBe(0)
  })

  it('remembers my own card from the local secret before the reveal', () => {
    const secrets = new Map([[secretKey('game-1', 1), { cardId: mine().id, salt: 's1' }]])
    expect(toPlayState(game('h', base()), secrets).myPickId).toBe(mine().id)
    expect(toPlayState(game('h', base())).myPickId).toBeNull()
    expect(toPlayState(game('h', base())).myPicked).toBe(true)
  })
})
