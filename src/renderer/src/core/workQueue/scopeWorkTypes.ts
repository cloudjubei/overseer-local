import type { SupervisorDrawerTab } from 'thefactory-ui/headless'
import type { ProcessResumeChoice } from 'thefactory-tools/types'

/** What answering a supervisor's ask sends to the run's resume route, but who decided. */
export interface SupervisorResume {
  choice: ProcessResumeChoice
  parkedAt: number
  recovery?: string
}

/** What a run or story socket event says of where it happened. */
export interface ScopeWorkEvent {
  projectId?: unknown
  groupId?: unknown
  alsoProjectIds?: unknown
  projectIds?: unknown
}

/** Where a page's supervisor drawer stands: shut, or open on a tab with an entry outlined. */
export type ScopeSupervisorDrawerState =
  | { open: false }
  | { open: true; tab?: SupervisorDrawerTab; highlightKey?: string }
