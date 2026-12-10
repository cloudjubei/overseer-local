import type { ProcessIntegrationMode, ProcessResumeChoice } from 'thefactory-tools/types'

/** What answering a supervisor's ask sends to the run's resume route, but who decided. */
export interface SupervisorResume {
  choice: ProcessResumeChoice
  parkedAt: number
  recovery?: string
  note?: string
  integration?: ProcessIntegrationMode
}

/** What a run or story socket event says of where it happened. */
export interface ScopeWorkEvent {
  projectId?: unknown
  groupId?: unknown
  alsoProjectIds?: unknown
  projectIds?: unknown
}
