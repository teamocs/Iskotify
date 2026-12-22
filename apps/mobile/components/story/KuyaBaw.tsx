import type { ComponentProps, ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated'
import { useTheme } from '../../theme/ThemeContext'
import { decorative } from '../ui/a11y'
import {
  AMBER, CAP, CLAPPER, EAR_LEFT, EAR_RIGHT, EYES, FACE, GRID, HORNS, MUZZLE, NOSTRILS, TASSEL, origin,
} from './kuyaParts'
import type { KuyaRig } from './useKuya'

/** How far down the grid the bell alone sits, so it starts in the middle. */
const BELL_OFFSET = 120

function Art({ size, d, fill }: { size: number; d: string; fill: string }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`} style={StyleSheet.absoluteFill}>
      <Path d={d} fill={fill} fillRule="evenodd" />
    </Svg>
  )
}

type LayerStyle = ComponentProps<typeof Animated.View>['style']
function Layer({ at, style, children }: { at: string; style?: LayerStyle; children: ReactNode }) {
  return <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: at }, style]}>{children}</Animated.View>
}

/**
 * Kuya Baw, drawn from the logo's own shapes and moved by a rig (useKuya).
 * Every part is a layer that only turns, scales, slides or fades, so the same
 * drawing runs on the UI thread on Android and iOS and as CSS transforms on
 * web. Decorative: what he reacts to is always also said in words.
 */
export function KuyaBaw({ rig, size, tone = 'dark' }: {
  rig: KuyaRig
  size: number
  /** `dark`: white on maroon. `light`: maroon on the page ground. */
  tone?: 'dark' | 'light'
}) {
  const { theme: t } = useTheme()
  const ink = tone === 'dark' ? t.textInverse : t.accent
  const ground = tone === 'dark' ? t.accent : t.bg
  const u = size / GRID

  const head = useAnimatedStyle(() => ({
    transform: [{ translateY: (rig.dip.value - (1 - Math.min(1, rig.horns.value)) * BELL_OFFSET) * u }],
  }))
  const horns = useAnimatedStyle(() => ({
    opacity: interpolate(rig.horns.value, [0, 0.15], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - rig.horns.value) * 60 * u }, { scaleX: 0.35 + rig.horns.value * 0.65 }, { scaleY: 0.1 + rig.horns.value * 0.9 }],
  }))
  const earL = useAnimatedStyle(() => ({
    opacity: interpolate(rig.ears.value, [0, 0.2], [0, 1], 'clamp'),
    transform: [{ rotate: `${(1 - rig.ears.value) * -70 - rig.swing.value * 0.5}deg` }, { scale: 0.4 + rig.ears.value * 0.6 }],
  }))
  const earR = useAnimatedStyle(() => ({
    opacity: interpolate(rig.ears.value, [0, 0.2], [0, 1], 'clamp'),
    transform: [{ rotate: `${(1 - rig.ears.value) * 70 - rig.swing.value * 0.5}deg` }, { scale: 0.4 + rig.ears.value * 0.6 }],
  }))
  const bell = useAnimatedStyle(() => ({ transform: [{ rotate: `${rig.swing.value}deg` }] }))
  const eyes = useAnimatedStyle(() => ({
    opacity: interpolate(rig.eyes.value, [0, 0.1], [0, 1], 'clamp'),
    transform: [{ scaleY: rig.eyes.value }],
  }))
  const nostrils = useAnimatedStyle(() => ({ opacity: Math.min(1, rig.ears.value) }))
  const clapper = useAnimatedStyle(() => ({ transform: [{ rotate: `${rig.clapper.value}deg` }] }))
  const cap = useAnimatedStyle(() => ({
    opacity: interpolate(rig.cap.value, [0, 0.1], [0, 1], 'clamp'),
    transform: [
      { translateY: (-(1 - rig.cap.value) * 320 - rig.toss.value) * u },
      { rotate: `${(1 - rig.cap.value) * -40 + rig.spin.value}deg` },
    ],
  }))
  const tassel = useAnimatedStyle(() => ({ transform: [{ rotate: `${rig.tassel.value}deg` }] }))

  return (
    <View {...decorative} testID="kuya-baw" style={{ width: size, height: size, pointerEvents: 'none' }}>
      <Layer at="50% 50%" style={head}>
        <Layer at={origin(147, 285)} style={earL}><Art size={size} d={EAR_LEFT} fill={ink} /></Layer>
        <Layer at={origin(365, 285)} style={earR}><Art size={size} d={EAR_RIGHT} fill={ink} /></Layer>
        <Layer at={origin(256, 249)} style={bell}>
          <Layer at={origin(256, 380)} style={clapper}><Art size={size} d={CLAPPER} fill={AMBER} /></Layer>
          <Art size={size} d={FACE} fill={ink} />
          <Layer at={origin(256, 318)} style={eyes}><Art size={size} d={EYES} fill={ground} /></Layer>
          <Art size={size} d={MUZZLE} fill={ink} />
          <Layer at="50% 50%" style={nostrils}><Art size={size} d={NOSTRILS} fill={ground} /></Layer>
        </Layer>
        <Layer at={origin(256, 235)} style={horns}><Art size={size} d={HORNS} fill={ink} /></Layer>
        <Layer at={origin(256, 112)} style={cap}>
          <Art size={size} d={CAP} fill={ink} />
          <Layer at={origin(381, 112)} style={tassel}><Art size={size} d={TASSEL} fill={AMBER} /></Layer>
        </Layer>
      </Layer>
    </View>
  )
}

/** The ring's sound: two thin amber circles travelling out from the bell. */
export function RingWaves({ rig, size }: { rig: KuyaRig; size: number }) {
  const first = useAnimatedStyle(() => ({
    opacity: interpolate(rig.wave.value, [0, 0.1, 1], [0, 0.8, 0]),
    transform: [{ scale: interpolate(rig.wave.value, [0, 1], [0.5, 1.35]) }],
  }))
  const second = useAnimatedStyle(() => ({
    opacity: interpolate(rig.wave.value, [0, 0.3, 0.4, 1], [0, 0, 0.55, 0]),
    transform: [{ scale: interpolate(rig.wave.value, [0.3, 1], [0.5, 1.1], 'clamp') }],
  }))
  const circle = {
    position: 'absolute' as const, width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: AMBER,
  }
  return (
    <View {...decorative} style={{ position: 'absolute', width: size, height: size, pointerEvents: 'none' }}>
      <Animated.View style={[circle, first]} />
      <Animated.View style={[circle, second]} />
    </View>
  )
}
