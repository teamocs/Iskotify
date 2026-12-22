import { useCallback, useMemo } from 'react'
import {
  Easing, cancelAnimation, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'

const st = motion.story
const out = Easing.out(Easing.cubic)

export interface KuyaRig {
  /** 0 = a plain bell, 1 = Kuya Baw. Horns, ears, eyes and cap each have their own. */
  horns: SharedValue<number>
  ears: SharedValue<number>
  eyes: SharedValue<number>
  cap: SharedValue<number>
  /** Degrees the bell and its clapper are turned. */
  swing: SharedValue<number>
  clapper: SharedValue<number>
  tassel: SharedValue<number>
  /** Head dip in grid units. */
  dip: SharedValue<number>
  /** Cap lift in grid units, and its spin in degrees. */
  toss: SharedValue<number>
  spin: SharedValue<number>
  /** 0 to 1 as each ring's sound wave travels out. */
  wave: SharedValue<number>
}

export interface Kuya {
  rig: KuyaRig
  /** Swing the bell. */
  ring: () => void
  /** A small nod: "got it". */
  nod: () => void
  /** Throw the cap and catch it. */
  cheer: () => void
  /** From a bell to Kuya Baw: horns, ears, eyes, then the cap lands. */
  wake: () => void
}

/**
 * Kuya Baw's joints and the few things he can do. Under Reduce Motion he is
 * always awake and still: the words and the cards carry the story.
 */
export function useKuya({ asleep = false }: { asleep?: boolean } = {}): Kuya {
  const { reduceMotion } = usePlatformCapabilities()
  const start = asleep && !reduceMotion ? 0 : 1
  const horns = useSharedValue(start)
  const ears = useSharedValue(start)
  const eyes = useSharedValue(start)
  const cap = useSharedValue(start)
  const swing = useSharedValue(0)
  const clapper = useSharedValue(0)
  const tassel = useSharedValue(0)
  const dip = useSharedValue(0)
  const toss = useSharedValue(0)
  const spin = useSharedValue(0)
  const wave = useSharedValue(1)

  const rig = useMemo<KuyaRig>(
    () => ({ horns, ears, eyes, cap, swing, clapper, tassel, dip, toss, spin, wave }),
    [horns, ears, eyes, cap, swing, clapper, tassel, dip, toss, spin, wave],
  )

  const ring = useCallback(() => {
    if (reduceMotion) return
    swing.value = withSequence(withTiming(15, { duration: st.strike, easing: out }), withSpring(0, st.bell))
    clapper.value = withSequence(withTiming(-20, { duration: st.strike, easing: out }), withSpring(0, st.clapper))
    tassel.value = withSequence(withTiming(-16, { duration: st.strike }), withSpring(0, st.clapper))
    cancelAnimation(wave)
    wave.value = 0
    wave.value = withTiming(1, { duration: st.count, easing: out })
  }, [reduceMotion, swing, clapper, tassel, wave])

  const nod = useCallback(() => {
    if (reduceMotion) return
    dip.value = withSequence(withTiming(16, { duration: st.strike, easing: out }), withSpring(0, st.settle))
    tassel.value = withSequence(withTiming(12, { duration: st.strike }), withSpring(0, st.clapper))
    // A blink on the way down.
    eyes.value = withSequence(withTiming(0.1, { duration: st.strike }), withTiming(1, { duration: st.strike }))
  }, [reduceMotion, dip, tassel, eyes])

  const cheer = useCallback(() => {
    if (reduceMotion) return
    toss.value = withSequence(
      withTiming(110, { duration: st.travel, easing: out }),
      withSpring(0, st.land),
    )
    spin.value = 0
    spin.value = withTiming(360, { duration: st.travel + st.beat, easing: Easing.inOut(Easing.quad) })
    dip.value = withSequence(
      withTiming(-14, { duration: st.strike }),
      withDelay(st.travel, withTiming(12, { duration: st.strike })),
      withSpring(0, st.settle),
    )
  }, [reduceMotion, toss, spin, dip])

  const wake = useCallback(() => {
    if (reduceMotion) return
    horns.value = withSpring(1, st.settle)
    ears.value = withDelay(st.beat / 2, withSpring(1, st.settle))
    eyes.value = withDelay(st.beat * 1.5, withTiming(1, { duration: st.strike * 2, easing: out }))
    cap.value = withDelay(st.beat * 2, withSpring(1, st.land))
    // The cap lands: the head gives, the tassel swings.
    dip.value = withDelay(st.beat * 3, withSequence(withTiming(12, { duration: st.strike }), withSpring(0, st.settle)))
    tassel.value = withDelay(st.beat * 3, withSequence(withTiming(24, { duration: st.strike }), withSpring(0, st.clapper)))
  }, [reduceMotion, horns, ears, eyes, cap, dip, tassel])

  return useMemo(() => ({ rig, ring, nod, cheer, wake }), [rig, ring, nod, cheer, wake])
}
