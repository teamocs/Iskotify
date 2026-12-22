import { useCallback, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** When practice shows answers. Mock exams, sprints and the diagnostic are always 'at-end'. */
export type AnswerStyle = 'as-you-go' | 'at-end'

const KEY = 'practice:answerStyle'

/** Screens that show the choice: the Practice tab stays mounted while Settings changes it. */
const listeners = new Set<(next: AnswerStyle) => void>()

/** The student's choice on this device; as you go until they pick. Never throws. */
export async function loadAnswerStyle(): Promise<AnswerStyle> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'at-end' ? 'at-end' : 'as-you-go'
  } catch {
    return 'as-you-go'
  }
}

/** The remembered choice and its setter. A choice that cannot be saved still applies on this screen. */
export function useAnswerStyle(): [AnswerStyle, (next: AnswerStyle) => void] {
  const [style, setStyle] = useState<AnswerStyle>('as-you-go')
  useEffect(() => {
    let alive = true
    void loadAnswerStyle().then(s => { if (alive) setStyle(s) })
    listeners.add(setStyle)
    return () => { alive = false; listeners.delete(setStyle) }
  }, [])
  const choose = useCallback((next: AnswerStyle) => {
    listeners.forEach(tell => tell(next))
    AsyncStorage.setItem(KEY, next).catch(e => console.warn('[answerStyle] save failed:', e))
  }, [])
  return [style, choose]
}
