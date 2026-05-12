import { useEffect, useRef, useState } from "react"

export function useSmoothTime(playbackTime: number, isPaused: boolean) {
  const baseTimeRef = useRef(playbackTime)
  const baseStampRef = useRef(performance.now())
  const rafRef = useRef<number | null>(null)
  const [smoothTime, setSmoothTime] = useState(playbackTime)

  useEffect(() => {
    baseTimeRef.current = playbackTime
    baseStampRef.current = performance.now()
    setSmoothTime(playbackTime)
  }, [playbackTime])

  useEffect(() => {
    if (isPaused) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }
    const tick = () => {
      const elapsed = (performance.now() - baseStampRef.current) / 1000
      setSmoothTime(baseTimeRef.current + elapsed)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [isPaused])

  return smoothTime
}
