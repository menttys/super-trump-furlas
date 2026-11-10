import { useEffect } from 'react'
import type { ComponentProps } from 'react'

import { StyleSheet } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { Skeleton } from '@/components/Skeleton'
import { useWorker } from '@/hooks/useWorker'
import { cardKey } from '@/utils/deck'

type GamePhotoProps = Omit<ComponentProps<typeof CardPhoto>, 'uri'> & {
  gameId: string
  cardId: string
  hasPhoto?: boolean
}

// A card's photo lives as a file on its vault record, so it is asked from the worker once and
// shown as soon as the bytes arrive. Cards without a photo show the stripes; a photo on its way
// pulses over them, so loading and having no photo don't look the same
export function GamePhoto({ gameId, cardId, hasPhoto, children, ...rest }: GamePhotoProps) {
  const { files, send } = useWorker()
  const key = cardKey(cardId)
  const data = files[`${gameId}/${key}`]

  useEffect(() => {
    if (hasPhoto && data === undefined) send({ type: 'getFile', gameId, key })
  }, [hasPhoto, data, gameId, key, send])

  return (
    <CardPhoto {...rest} uri={data ? `data:image/jpeg;base64,${data}` : undefined}>
      {hasPhoto && data === undefined && (
        <Skeleton height='100%' radius={0} style={styles.loading} />
      )}
      {children}
    </CardPhoto>
  )
}

const styles = StyleSheet.create(() => ({
  loading: {
    position: 'absolute',
    top: 0,
    left: 0
  }
}))
