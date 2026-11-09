import type { PlayableStat } from '@/utils/stats'

// The leader sees their own choice (Overall until they pick); the follower waits for the lead
export function getActiveStat({
  custom,
  iLead,
  chips,
  statId,
  stat
}: {
  custom: boolean
  iLead: boolean
  chips: PlayableStat[]
  statId: string | null
  stat: PlayableStat | null
}): PlayableStat | null {
  if (!custom) return null
  if (!iLead) return stat
  return chips.find(({ id }) => id === statId) ?? chips[0]
}

export function getReadyLabel(locked: boolean, leadsWithStat: boolean, statName?: string) {
  if (locked) return 'Both ready · revealing…'
  if (leadsWithStat && statName) return `Play ${statName} · Ready`
  return 'Ready'
}

type PlayStatusInput = {
  locked: boolean
  custom: boolean
  iLead: boolean
  confirmed: boolean
  waitingForLead: boolean
  opponentPicked: boolean
  opponentName: string
  statName?: string
}

// What the banner says about the opponent, and the line under it
export function getPlayStatus(input: PlayStatusInput): { status: string; statusDetail: string } {
  const { locked, custom, iLead, confirmed, waitingForLead, opponentPicked, opponentName } = input
  const { statName } = input

  if (locked) {
    return { status: 'Both cards are in', statusDetail: 'Your picks are sealed for this round.' }
  }
  if (custom && iLead) {
    return confirmed
      ? {
          status: `${opponentName} sees ${statName}`,
          statusDetail: `They are picking a card to beat yours on ${statName}…`
        }
      : {
          status: `${opponentName} is waiting for your lead`,
          statusDetail: 'They only see the stat you choose, never your card.'
        }
  }
  if (waitingForLead) {
    return {
      status: `${opponentName} is choosing the stat…`,
      statusDetail: 'No rush. The stat shows up here when they play.'
    }
  }
  if (opponentPicked) {
    return {
      status: `${opponentName} sealed a card and is playing ${statName ?? ''}`.trim(),
      statusDetail: 'Pick a card and press Ready.'
    }
  }
  return {
    status: `${opponentName} is choosing…`,
    statusDetail: 'No rush. Your pick is saved even if they go offline.'
  }
}
