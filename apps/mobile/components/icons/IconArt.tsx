import { memo, useId } from 'react'
import { Platform } from 'react-native'
import Svg, { Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { decorative } from '../ui/a11y'
import type { AppIconName } from './names'
import { DEPTH_FROM, paintIcon, type Hole, type Paint } from './paint'

/** The light on a piece: a wash from the top, and on panes a thin rim that is gone by 60% of the height. */
const WASH = { pane: 0.24, solid: 0.16 }
const RIM = { opacity: 0.8, width: 0.7 }
// A mask keeps what is white and clears what is black: not colours anyone sees.
const KEEP = 'white'
const CLEAR = 'black'
/** react-native-svg writes every prop onto the DOM element, so the web gets only the one it knows. */
const silent = Platform.OS === 'web' ? { 'aria-hidden': true } as const : decorative
const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function HolePath({ hole: h }: { hole: Hole }) {
  return (
    <Path
      d={h.d}
      fill={h.filled ? CLEAR : 'none'}
      fillOpacity={1 - h.keep}
      stroke={h.w ? CLEAR : 'none'}
      strokeWidth={h.w}
      {...round}
    />
  )
}

interface Props {
  name: AppIconName
  size: number
  color: string
  /** Draw this layer alone (while the icon plays). The whole icon when left out. */
  layer?: number
}

/**
 * An icon as one plain Svg. Ids are unique per instance: the web build puts
 * every icon on the page in one document, where a shared id would take the
 * first icon's mask for all of them.
 */
export const IconArt = memo(function IconArt({ name, size, color, layer }: Props) {
  const { theme: t } = useTheme()
  const id = `icon-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const deep = size >= DEPTH_FROM
  const layers = paintIcon(name, deep, layer !== undefined)
  const groups: readonly Paint[] = layer === undefined ? layers.flat() : layers[layer]!
  return (
    <Svg {...silent} width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        {deep ? (
          <LinearGradient id={`${id}-wash`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.textInverse} stopOpacity={1} />
            <Stop offset="0.7" stopColor={t.textInverse} stopOpacity={0} />
          </LinearGradient>
        ) : null}
        {deep ? (
          <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.textInverse} stopOpacity={RIM.opacity} />
            <Stop offset="0.6" stopColor={t.textInverse} stopOpacity={0} />
          </LinearGradient>
        ) : null}
        {groups.map((g, i) => g.holes.length ? (
          <Mask key={i} id={`${id}-${i}`} maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
            <Rect x={0} y={0} width={24} height={24} fill={KEEP} />
            {g.holes.map((h, j) => <HolePath key={j} hole={h} />)}
          </Mask>
        ) : null)}
      </Defs>
      {groups.map((g, i) => (
        <G key={i} mask={g.holes.length ? `url(#${id}-${i})` : undefined}>
          {g.shapes.map((s, j) => s.w ? (
            <Path key={j} d={s.d} fill="none" stroke={color} strokeOpacity={s.opacity} strokeWidth={s.w} {...round} />
          ) : (
            <G key={j}>
              <Path d={s.d} fill={color} fillOpacity={s.opacity} />
              {deep ? <Path d={s.d} fill={`url(#${id}-wash)`} fillOpacity={s.pane ? WASH.pane : WASH.solid} /> : null}
              {s.pane ? <Path d={s.d} fill="none" stroke={`url(#${id}-rim)`} strokeWidth={RIM.width} /> : null}
            </G>
          ))}
        </G>
      ))}
    </Svg>
  )
})
