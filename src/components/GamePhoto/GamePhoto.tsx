import { useEffect } from 'react'
import type { ComponentProps } from 'react'

import { CardPhoto } from '@/components/CardPhoto'
import { useWorker } from '@/hooks/useWorker'
import { cardKey } from '@/utils/deck'

type GamePhotoProps = Omit<ComponentProps<typeof CardPhoto>, 'uri'> & {
  gameId: string
  cardId: string
  hasPhoto?: boolean
}

// A card's photo lives as a file on its vault record, so it is asked from the worker once and
// shown as soon as the bytes arrive. Until then, and for cards without a photo, the stripes show
export function GamePhoto({ gameId, cardId, hasPhoto, ...rest }: GamePhotoProps) {
  const { files, send } = useWorker()
  const key = cardKey(cardId)
  const data = files[`${gameId}/${key}`]

  useEffect(() => {
    if (hasPhoto && data === undefined) send({ type: 'getFile', gameId, key })
  }, [hasPhoto, data, gameId, key, send])

  return <CardPhoto {...rest} uri={data ? `data:image/jpeg;base64,${data}` : undefined} />
}
