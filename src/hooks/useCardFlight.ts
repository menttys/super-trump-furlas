import { useRef, useState } from 'react'
import type { View } from 'react-native'
import {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import type { HandCard } from '@/hooks/useWorker'

type Box = { x: number; y: number; width: number; height: number }

export type FlightCard = Pick<HandCard, 'id' | 'name' | 'points' | 'values' | 'overall'>

export type Flight = FlightCard & { from: Box; to: Box }

// A picked hand card flies from its slot into the big preview card
export function useCardFlight() {
  const cardRefs = useRef(new Map<string, View>())
  const previewRef = useRef<View>(null)
  const progress = useSharedValue(0)
  const [flight, setFlight] = useState<Flight | null>(null)

  const flightStyle = useAnimatedStyle(() => {
    if (!flight) return {}
    const { from, to } = flight
    return {
      transform: [
        {
          translateX: interpolate(
            progress.value,
            [0, 1],
            [0, to.x + to.width / 2 - (from.x + from.width / 2)]
          )
        },
        {
          translateY: interpolate(
            progress.value,
            [0, 1],
            [0, to.y + to.height - 40 - (from.y + from.height)]
          )
        },
        { scale: interpolate(progress.value, [0, 1], [1, 1.6]) }
      ],
      opacity: interpolate(progress.value, [0, 0.85, 1], [1, 1, 0])
    }
  })

  const registerCardRef = (id: string, node: View | null) => {
    if (node) cardRefs.current.set(id, node)
    else cardRefs.current.delete(id)
  }

  const fly = (card: FlightCard) => {
    const slot = cardRefs.current.get(card.id)
    const target = previewRef.current
    if (!slot || !target) return
    slot.measureInWindow((sx, sy, sw, sh) => {
      target.measureInWindow((tx, ty, tw, th) => {
        cancelAnimation(progress)
        progress.value = 0
        setFlight({
          id: card.id,
          name: card.name,
          points: card.points,
          values: card.values,
          overall: card.overall,
          from: { x: sx, y: sy, width: sw, height: sh },
          to: { x: tx, y: ty, width: tw, height: th }
        })
        progress.value = withTiming(
          1,
          { duration: 380, easing: Easing.out(Easing.cubic) },
          (finished) => {
            if (finished) runOnJS(setFlight)(null)
          }
        )
      })
    })
  }

  return { flight, flightStyle, previewRef, registerCardRef, fly }
}
