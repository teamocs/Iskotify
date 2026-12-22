// Pure per-question timing accumulator shared by all four practice engines
// (exam/[slug].tsx, upcat/[subtest].tsx, diagnostic/index.tsx, FlashcardExam).
// No React/DB — callers own a TimingState in a ref and drive it from an
// idx-change effect, then read the final per-question elapsed map at submit().
//
// Revisits add up: going back to a previously-viewed question and later
// leaving it again accumulates onto that question's existing total rather
// than overwriting it, since onIdxChange always ADDS the just-elapsed delta.

export interface TimingState {
  /** Accumulated milliseconds spent on each question index so far. */
  elapsedByIdx: Record<number, number>
  /** The index currently being timed. */
  currentIdx: number
  /** Timestamp (ms) when timing on currentIdx began (or was last resumed). */
  sinceTs: number
  /** Questions already checked: reading their explanation is not answering time. */
  stopped?: number[]
}

/** The totals with the question on screen counted up to `now`. */
function foldCurrent(state: TimingState, now: number): Record<number, number> {
  if (state.stopped?.includes(state.currentIdx)) return state.elapsedByIdx
  return {
    ...state.elapsedByIdx,
    [state.currentIdx]: (state.elapsedByIdx[state.currentIdx] ?? 0) + Math.max(0, now - state.sinceTs),
  }
}

/** Starts a fresh timing state, timing `initialIdx` beginning at `now`. */
export function createTimingState(initialIdx: number, now: number): TimingState {
  return { elapsedByIdx: {}, currentIdx: initialIdx, sinceTs: now }
}

/**
 * Call whenever the visible question index changes. Adds the time spent on
 * the OUTGOING index to its running total, then starts timing `newIdx` from
 * `now`. A no-op (returns the same reference) when `newIdx` matches the
 * state's current index, so it's safe to call from an effect that also fires
 * on initial mount.
 */
export function onIdxChange(state: TimingState, newIdx: number, now: number): TimingState {
  if (newIdx === state.currentIdx) return state
  return { ...state, elapsedByIdx: foldCurrent(state, now), currentIdx: newIdx, sinceTs: now }
}

/** The question on screen was checked: its answering time ends here for good. */
export function stopTiming(state: TimingState, now: number): TimingState {
  return { ...state, elapsedByIdx: foldCurrent(state, now), sinceTs: now, stopped: [...(state.stopped ?? []), state.currentIdx] }
}

/** Leaves out a break (the app was in the background for `awayMs`) from the question on screen. */
export function skipTime(state: TimingState, awayMs: number): TimingState {
  return { ...state, sinceTs: state.sinceTs + awayMs }
}

/**
 * Call once at submit() time to fold in the time spent on the
 * currently-displayed question (which never got an onIdxChange call since
 * nothing came after it) and return the final elapsed-per-index map. Pure —
 * does not mutate `state`.
 */
export function finalizeTiming(state: TimingState, now: number): Record<number, number> {
  return foldCurrent(state, now)
}
