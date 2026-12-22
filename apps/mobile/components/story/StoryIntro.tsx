import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BackHandler, Platform, ScrollView, View, useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated'
import { motion, radius, spacing } from '../../theme/tokens'
import { useTheme } from '../../theme/ThemeContext'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { selection } from '../../lib/haptics'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing, heading } from '../ui/a11y'
import { TAGLINE } from '../auth/BrandPanel'
import { BanigBurst } from './Banig'
import { KuyaBaw, RingWaves } from './KuyaBaw'
import { Reveal } from './Reveal'
import { Stage } from './Stage'
import { StoryButton } from './StoryButton'
import { Wordmark } from './Wordmark'
import { AnswerScene, DatesScene, MatScene, RINGS } from './scenes'
import { useKuya } from './useKuya'
import { stageFocusProps, useStageFocus } from './useStageFocus'

const SCENES = [
  { title: 'Dates come to you', body: 'Follow an exam or a scholarship and Kuya Baw rings before its dates.' },
  { title: 'Every answer teaches you', body: 'Right or not, you see why. That is how practice sticks.' },
  { title: 'Scholarships, step by step', body: 'See what each one asks for, then tick it off.' },
] as const

const COLUMN = 440
/** On a big window the scene, its words and the button are one centred group. */
const GROUP_HEIGHT = 620
const SCENE_HEIGHT = 230
/** When the bell first rings, then turns into Kuya Baw. */
const RING_AT = 420
const WAKE_AT = RING_AT + 420
const DOUBLE_TAP = 350

/**
 * The opening of onboarding: a bell rings and turns out to be Kuya Baw, then
 * three scenes the student plays with (ring him, answer him, tick with him).
 * Every scene can be passed with one tap, and Skip is there as soon as the
 * stage is. Under Reduce Motion the same scenes stand still and fade.
 */
export function StoryIntro({ leaving, onLeave, onLeft }: {
  leaving: boolean
  /** The student is done (or skipped): show what is underneath. */
  onLeave: () => void
  /** The stage has gone. */
  onLeft: () => void
}) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const { width, height, fontScale } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const kuya = useKuya({ asleep: true })
  const [awake, setAwake] = useState(reduceMotion)
  // 0 is the opening; 1 to 3 are the scenes.
  const [scene, setScene] = useState(0)
  const [rings, setRings] = useState(0)
  const [burst, setBurst] = useState(0)
  const titleRef = useStageFocus(scene === 0 ? null : scene)

  const short = height < 640
  const roomy = width >= 768 && height >= 700
  // Too little room for a scene to be sure to fit: let it scroll.
  const tight = height < 600 || fontScale > 1.15
  const inner = Math.min(width - spacing.xl * 2, COLUMN)
  const big = Math.min(inner * 0.72, height * 0.32, 300)
  const small = short ? 84 : Math.min(184, height * 0.22)
  // Where he stands: the middle of the screen, then the top of the scene.
  const dock = useSharedValue(0)
  const dockTop = insets.top + (short ? 44 : roomy ? Math.max(56, (height - GROUP_HEIGHT) / 2) : 56)

  const { ring, wake, nod, cheer } = kuya
  useEffect(() => {
    if (reduceMotion) return
    const a = setTimeout(() => { ring(); selection() }, RING_AT)
    const b = setTimeout(() => { setAwake(true); wake() }, WAKE_AT)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [reduceMotion, ring, wake])

  const go = useCallback((to: number) => {
    setScene(to)
    if (to === 1) setRings(0)
    dock.value = reduceMotion ? (to ? 1 : 0) : withTiming(to ? 1 : 0, { duration: motion.story.travel, easing: Easing.inOut(Easing.cubic) })
    if (to === 1) return
    nod()
  }, [dock, reduceMotion, nod])

  // A double tap is one tap: it must not jump over a scene.
  const movedAt = useRef(0)
  const next = useCallback(() => {
    if (Date.now() - movedAt.current < DOUBLE_TAP) return
    movedAt.current = Date.now()
    selection()
    if (scene >= SCENES.length) onLeave()
    else go(scene + 1)
  }, [scene, go, onLeave])

  const ringIt = useCallback(() => {
    selection()
    ring()
    if (scene === 1) setRings(n => Math.min(RINGS, n + 1))
  }, [ring, scene])

  // He rings the first date himself, so the scene shows what a ring does.
  useEffect(() => {
    if (scene !== 1) return
    const id = setTimeout(() => { ring(); setRings(n => Math.max(1, n)) }, reduceMotion ? 0 : motion.story.travel)
    return () => clearTimeout(id)
  }, [scene, reduceMotion, ring])

  // Android Back: the scene before; on the opening the system handles it.
  const sceneRef = useRef(scene)
  sceneRef.current = scene
  useEffect(() => {
    if (Platform.OS === 'web') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sceneRef.current === 0) return false
      go(sceneRef.current - 1)
      return true
    })
    return () => sub.remove()
  }, [go])

  const kuyaStyle = useAnimatedStyle(() => {
    const k = dock.value
    const s = 1 + (small / big - 1) * k
    const y = height * 0.36 - big / 2
    return { transform: [{ translateY: y + (dockTop - (big - small) / 2 - y) * k }, { scale: s }] }
  })
  // The bell starts dead centre, on its disc, and steps up as he wakes.
  const lift = useSharedValue(reduceMotion ? 0 : height * 0.5 - height * 0.36)
  useEffect(() => {
    if (awake) lift.value = reduceMotion ? 0 : withTiming(0, { duration: motion.story.flood, easing: Easing.inOut(Easing.cubic) })
  }, [awake, reduceMotion, lift])
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }))

  const caption = SCENES[scene - 1]
  const waiting = scene === 1 && rings > 0 && rings < RINGS

  return (
    <View testID="story-intro" style={{ flex: 1 }}>
      <Stage open={awake} seeded leaving={leaving} onLeft={onLeft}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, liftStyle]}>
          <Animated.View style={[{ width: big, height: big, alignItems: 'center', justifyContent: 'center' }, kuyaStyle]}>
            <RingWaves rig={kuya.rig} size={big} />
            <BanigBurst play={burst} spread={big} />
            {waiting ? <Beckon size={big} /> : null}
            <PressableScale
              onPress={ringIt}
              accessibilityRole="button"
              accessibilityLabel={scene === 1 ? 'Ring Kuya Baw to bring the next date' : 'Ring Kuya Baw'}
              style={({ focused }) => [{ borderRadius: radius.sheet }, focusRing(t.textInverse, focused)]}
            >
              <KuyaBaw rig={kuya.rig} size={big} />
            </PressableScale>
          </Animated.View>
        </Animated.View>

        {awake ? (
          <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.lg, paddingHorizontal: spacing.xl }}>
            <View pointerEvents="box-none" style={{ alignItems: 'flex-end', marginRight: -spacing.sm }}>
              <Reveal from={0} delay={motion.story.flood}>
                <StoryButton quiet label="Skip" accessibilityLabel="Skip the intro" onPress={onLeave} />
              </Reveal>
            </View>

            {scene === 0 ? (
              <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: roomy ? height * 0.12 : 0 }}>
                <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.36 + big * 0.56 - insets.top - 48, alignItems: 'center', gap: spacing.md }}>
                  <Reveal delay={motion.story.beat * 2} from={36}>
                    <View {...decorative}><Wordmark width={Math.min(inner * 0.72, 280)} color={t.textInverse} /></View>
                  </Reveal>
                  <Reveal delay={motion.story.beat * 3} from={16}>
                    <Text {...heading(1)} role="title3" color={t.textInverse} style={{ textAlign: 'center' }} maxFontSizeMultiplier={1.3}>
                      {TAGLINE}
                    </Text>
                  </Reveal>
                </View>
                <Reveal delay={motion.story.beat * 4} from={40} style={{ width: inner, alignSelf: 'center', gap: spacing.md }}>
                  {/* A phone on its side has no room for this line above the button. */}
                  {height < 480 ? null : (
                    <Text role="body" color={t.textInverse} style={{ textAlign: 'center' }} maxFontSizeMultiplier={1.4}>
                      Meet Kuya Baw. He keeps your dates and studies with you.
                    </Text>
                  )}
                  <StoryButton label="Say hello" onPress={next} />
                </Reveal>
              </View>
            ) : (
              <View pointerEvents="box-none" style={{ flex: 1, width: inner, alignSelf: 'center' }}>
                <View pointerEvents="none" style={{ height: dockTop + small - insets.top - 48 + spacing.lg }} />
                {/* Read as words, then the thing to do, then Next; drawn with the words below. */}
                <View key={scene} pointerEvents="box-none" style={[{ flexDirection: 'column-reverse' }, roomy ? null : { flex: 1 }]}>
                  <View style={{ gap: spacing.sm, paddingTop: spacing.md }}>
                    <Reveal from={20}>
                      <Text ref={titleRef} {...heading(1)} {...stageFocusProps} role={short ? 'title2' : 'title1'} color={t.textInverse} maxFontSizeMultiplier={1.3}>{caption!.title}</Text>
                    </Reveal>
                    <Reveal from={20} delay={motion.story.beat / 3}>
                      <Text role="body" color={t.textInverse} maxFontSizeMultiplier={1.4}>{caption!.body}</Text>
                    </Reveal>
                  </View>
                  <SceneBox scroll={tight} minHeight={roomy ? SCENE_HEIGHT : undefined}>
                    {scene === 1 ? <DatesScene rings={rings} /> : null}
                    {scene === 2 ? <AnswerScene kuya={kuya} /> : null}
                    {scene === 3 ? (
                      <MatScene width={inner} onTick={nod} onComplete={() => { cheer(); setBurst(n => n + 1) }} />
                    ) : null}
                  </SceneBox>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingTop: spacing.lg }}>
                  <Dots current={scene} total={SCENES.length} />
                  <View style={{ flex: 1 }}>
                    <StoryButton label={scene === SCENES.length ? 'Set up my plan' : 'Next'} onPress={next} />
                  </View>
                </View>
              </View>
            )}
          </View>
        ) : null}
      </Stage>
    </View>
  )
}

function SceneBox({ scroll, minHeight, children }: { scroll: boolean; minHeight?: number; children: ReactNode }) {
  if (!scroll) return <View pointerEvents="box-none" style={minHeight ? { minHeight } : { flex: 1 }}>{children}</View>
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
}

/** A slow amber halo on the bell while there are dates left to ring down. */
function Beckon({ size }: { size: number }) {
  const { reduceMotion } = usePlatformCapabilities()
  const p = useSharedValue(0)
  useEffect(() => {
    if (reduceMotion) return
    p.value = withDelay(motion.story.count, withRepeat(withSequence(withTiming(1, { duration: motion.story.count }), withTiming(0, { duration: motion.story.count })), 3))
  }, [reduceMotion, p])
  const style = useAnimatedStyle(() => ({ opacity: p.value * 0.5, transform: [{ scale: 0.98 + p.value * 0.08 }] }))
  return (
    <Animated.View
      {...decorative}
      style={[{ position: 'absolute', width: size * 1.1, height: size * 1.1, borderRadius: size, borderWidth: 3, borderColor: '#E8A33D', pointerEvents: 'none' }, style]}
    />
  )
}

function Dots({ current, total }: { current: number; total: number }) {
  const { theme: t } = useTheme()
  return (
    <View accessible accessibilityLabel={`${current} of ${total}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            width: 10, height: 10, backgroundColor: i + 1 === current ? '#E8A33D' : t.textInverse,
            opacity: i + 1 === current ? 1 : 0.45, transform: [{ scaleY: 0.4167 }, { rotate: '45deg' }, { scale: 1.3 }],
          }}
        />
      ))}
    </View>
  )
}
