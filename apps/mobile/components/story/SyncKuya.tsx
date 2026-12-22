import { useEffect } from 'react'
import { View } from 'react-native'
import { spacing } from '../../theme/tokens'
import { KuyaBaw, RingWaves } from './KuyaBaw'
import { useKuya } from './useKuya'

const SIZE = 132
const EVERY = 2600

/** Kuya Baw while the first download runs: he rings every so often, so the wait is alive. */
export function SyncKuya({ ringing }: { ringing: boolean }) {
  const { rig, ring } = useKuya()
  useEffect(() => {
    if (!ringing) return
    const first = setTimeout(ring, 300)
    const id = setInterval(ring, EVERY)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [ringing, ring])
  return (
    <View style={{ width: SIZE, height: SIZE, marginBottom: spacing.xxl }}>
      <RingWaves rig={rig} size={SIZE} />
      <KuyaBaw rig={rig} size={SIZE} tone="light" />
    </View>
  )
}

/** Kuya Baw at a finish: he throws his cap once, as the screen arrives. */
export function CheerKuya({ size = 112 }: { size?: number }) {
  const { rig, cheer } = useKuya()
  useEffect(() => {
    const id = setTimeout(cheer, 350)
    return () => clearTimeout(id)
  }, [cheer])
  return <KuyaBaw rig={rig} size={size} tone="light" />
}
