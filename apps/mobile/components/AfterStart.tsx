import { createContext, useContext, type ReactNode } from 'react'

/** True once the launch work is done. True by default, so a screen rendered on its own just shows. */
export const AppReadyContext = createContext(true)

/**
 * Mounts its page only after launch. The web opens the page behind the start
 * screen while the student's backup is still being restored: a form that read
 * its values then would show old or empty ones, and Save would write them over
 * the real ones.
 */
export function AfterStart({ children }: { children: ReactNode }) {
  return useContext(AppReadyContext) ? children : null
}
