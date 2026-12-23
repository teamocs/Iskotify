import { useEffect, useMemo } from 'react'
import { useIsFocused } from 'expo-router'
import { useStudyPlan } from './useStudyPlan'
import { useUnfinishedMocks } from './useUnfinishedMocks'
import { pickNextStep } from '../utils/todayNextStep'
import { localDayIndex } from '../utils/localDay'
import { success } from '../lib/haptics'

/** Today and Practice both stay mounted: shared, so finishing the day is felt once a day. */
let dayOpen = false
let feltOn: number | null = null

/** The one next step, the same on Today and Practice: an unfinished mock, else the first open task of today's plan. */
export function useNextStep(topicNameById: Map<string, string>) {
  const plan = useStudyPlan()
  const unfinished = useUnfinishedMocks()
  const { items, loading, error, tomorrowItemCount } = plan
  const { resume } = unfinished
  const step = useMemo(
    () => pickNextStep({ items, loading, error: !!error, tomorrowItemCount, topicNameById, resume }),
    [items, loading, error, tomorrowItemCount, topicNameById, resume],
  )

  const focused = useIsFocused()
  const finished = step.kind === 'done' && step.reason === 'complete'
  useEffect(() => {
    if (step.kind === 'task') dayOpen = true
    else if (finished && focused && dayOpen) {
      dayOpen = false
      const today = localDayIndex(Date.now())
      if (feltOn !== today) success()
      feltOn = today
    }
  }, [step.kind, finished, focused])

  return { step, plan, unfinished }
}
