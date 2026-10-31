import { useEffect, useRef, useState } from 'react'

import { useWorker } from '@/hooks/useWorker'
import { createRef } from '@/utils/ref'

// Leaving deletes the vault, so the screen only moves on once the worker confirms it
export function useLeaveGame(onLeft: () => void) {
  const { results, send } = useWorker()
  const [ref, setRef] = useState<string | null>(null)
  const result = ref ? results[ref] : undefined
  const left = result?.status === 'done'

  const latestOnLeft = useRef(onLeft)
  latestOnLeft.current = onLeft

  useEffect(() => {
    if (left) latestOnLeft.current()
  }, [left])

  const leave = (gameId: string) => {
    const nextRef = createRef()
    setRef(nextRef)
    send({ type: 'leaveGame', ref: nextRef, gameId })
  }

  return {
    leave,
    leaving: result?.status === 'pending' || left,
    leaveError: result?.status === 'error' ? result.message : undefined
  }
}
