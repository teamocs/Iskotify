import { useMemo } from 'react'
import { useStudyPlan } from './useStudyPlan'
import { useUnfinishedMocks } from './useUnfinishedMocks'
import { pickNextStep } from '../utils/todayNextStep'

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
  return { step, plan, unfinished }
}
