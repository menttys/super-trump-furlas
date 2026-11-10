import { useState } from 'react'

import { useWorker } from '@/hooks/useWorker'
import { createRef } from '@/utils/ref'

// Saves a finished game's name, stats and cards as a deck other games can start from
export function useSaveTemplate() {
  const { results, send } = useWorker()
  const [ref, setRef] = useState<string | null>(null)
  const status = ref ? results[ref]?.status : undefined

  const save = (gameId: string) => {
    const next = createRef()
    setRef(next)
    send({ type: 'saveTemplate', ref: next, gameId })
  }

  return { save, saving: status === 'pending', saved: status === 'done' }
}
