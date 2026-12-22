import { useEffect, useState } from 'react'
import { motion } from '../theme/tokens'
import { usePlatformCapabilities } from './usePlatformCapabilities'

/**
 * 0 to 1, eased out, once, when the component mounts (motion.curve.smooth's
 * time). For a drawing and a number that must move together. Always 1 under
 * Reduce Motion; changing that setting later never replays it.
 */
export function useCountIn(): number {
  const { reduceMotion } = usePlatformCapabilities()
  const [progress, setProgress] = useState(reduceMotion ? 1 : 0)
  useEffect(() => {
    if (reduceMotion) return
    let frame = 0
    const start = Date.now()
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / motion.curve.smooth.duration)
      setProgress(1 - (1 - p) ** 3)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // Once per mount: the setting is read when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return progress
}
