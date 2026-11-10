import { useEffect, useState } from 'react'

// Counts down once a second while active and calls onDone at zero; unmounting cancels it
export function useCountdown(seconds: number, active: boolean, onDone: () => void) {
  const [secondsLeft, setSecondsLeft] = useState(seconds)
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearInterval(timer)
  }, [active])
  useEffect(() => {
    if (active && secondsLeft <= 0) onDone()
  }, [active, secondsLeft, onDone])
  return Math.max(secondsLeft, 0)
}
