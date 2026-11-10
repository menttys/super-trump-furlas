import { useEffect, useRef, useState } from 'react'

// The follower is told calmly when the leader switches the stat they are already looking at.
// Returns the stat id it was changed from, or null.
export function useStatChangeNotice(round: number | undefined, followerStatId: string | null) {
  const seenStat = useRef<{ round: number; id: string } | null>(null)
  const [changedFrom, setChangedFrom] = useState<string | null>(null)
  useEffect(() => {
    if (round === undefined || !followerStatId) {
      seenStat.current = null
      setChangedFrom(null)
      return
    }
    const seen = seenStat.current
    if (seen && seen.round === round && seen.id !== followerStatId) {
      setChangedFrom(seen.id)
    } else if (!seen || seen.round !== round) {
      setChangedFrom(null)
    }
    seenStat.current = { round, id: followerStatId }
  }, [round, followerStatId])

  return changedFrom
}
