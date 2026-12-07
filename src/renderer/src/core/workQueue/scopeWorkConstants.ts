import type { SupervisorAnswerView } from 'thefactory-ui/headless'
import type { WorkQueueScope } from 'thefactory-tools/types'

/** The whole Overseer as a queue's and a supervisor's scope. */
export const OVERSEER_WORK_SCOPE: WorkQueueScope = { kind: 'overseer' }

/** The socket events about runs and stories that change what the queue and the supervisor show. */
export const SCOPE_WORK_REFRESH_EVENTS: readonly string[] = [
  'process:run-update',
  'process:group-run-update',
  'stories:updated',
  'groupStories:updated',
]

/** How long a burst of events is gathered into one read of the panels. */
export const SCOPE_WORK_REFRESH_DELAY_MS = 1500

/** Answers the resume route does not take: picking one opens the run, where it is answered. */
export const SUPERVISOR_ANSWERS_OPENING_RUN: readonly SupervisorAnswerView['choice'][] = [
  'delegate',
]

/** The park answer that takes a way a failed step offered: sent as a retry naming it by its label. */
export const SUPERVISOR_RECOVER_ANSWER = 'recover'

/** The fixed general chat the Overseer's supervisor speaks in, by its timestamp. */
export const OVERSEER_SUPERVISOR_CHAT_TIMESTAMP = 'supervisor'

export const SCOPE_WORK_COPY = {
  answerFailed: 'Your answer could not be sent.',
} as const

/** The whole Overseer's name under the supervisor drawer's title. */
export const OVERSEER_SCOPE_NAME = 'Whole Overseer'

/** What a screen reader calls the docked supervisor drawer. */
export const SUPERVISOR_DOCK_LABEL = 'Supervisor'
