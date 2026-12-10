import { isProcessRunActive } from 'thefactory-ui/headless'
import type {
  GroupStoryView,
  SupervisorAnswerView,
  SupervisorAskView,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import type { ProcessResumeChoice, WorkQueueScope } from 'thefactory-tools/types'

import {
  OVERSEER_SUPERVISOR_CHAT_TIMESTAMP,
  SUPERVISOR_ANSWERS_OPENING_RUN,
  SUPERVISOR_RECOVER_ANSWER,
} from './scopeWorkConstants'
import type { ScopeWorkEvent, SupervisorResume } from './scopeWorkTypes'

/**
 * What one of the supervisor's ready answers sends to the stopped run's
 * resume route, naming the stop it answers, with its note and, approving a
 * sign-off, how it brings the work in: a way a failed step offered goes
 * as a retry naming it by its label, any other answer as it is. `undefined`
 * for an answer the route does not take, which is given on the run's page. Pure.
 */
export function supervisorResume(
  ask: Pick<SupervisorAskView, 'parkedAt'>,
  answer: SupervisorAnswerView,
): SupervisorResume | undefined {
  if (SUPERVISOR_ANSWERS_OPENING_RUN.includes(answer.choice)) return undefined
  const carried = {
    ...(answer.note ? { note: answer.note } : {}),
    ...(answer.integration ? { integration: answer.integration } : {}),
  }
  if (answer.choice === SUPERVISOR_RECOVER_ANSWER) {
    return { choice: 'retry', parkedAt: ask.parkedAt, recovery: answer.label, ...carried }
  }
  return { choice: answer.choice as ProcessResumeChoice, parkedAt: ask.parkedAt, ...carried }
}

function eventProjectIds(event: ScopeWorkEvent): string[] {
  const listed = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  return [event.projectId, ...listed(event.alsoProjectIds), ...listed(event.projectIds)].filter(
    (id): id is string => typeof id === 'string',
  )
}

function eventOf(data: unknown): ScopeWorkEvent {
  return typeof data === 'object' && data !== null ? data : {}
}

/**
 * Whether a run or story event may change what a scope's queue and supervisor
 * show: anything for the whole Overseer; for a project, an event naming it, or
 * naming no project nor group; for a group, one naming it or one of its
 * projects, or naming neither. Pure.
 */
export function scopeWorkEventConcerns(
  scope: WorkQueueScope,
  memberProjectIds: readonly string[],
  data: unknown,
): boolean {
  if (scope.kind === 'overseer') return true
  const event = eventOf(data)
  const projectIds = eventProjectIds(event)
  if (scope.kind === 'project') {
    return projectIds.length > 0
      ? projectIds.includes(scope.projectId)
      : event.groupId === undefined
  }
  if (event.groupId === scope.groupId) return true
  if (projectIds.length > 0) return projectIds.some((id) => memberProjectIds.includes(id))
  return event.groupId === undefined
}

/** The chat a scope's supervisor works in, as the backend keeps it: its project's, its group's, the Overseer's fixed general chat. Pure. */
export function supervisorChatContext(scope: WorkQueueScope): ChatContext {
  if (scope.kind === 'project') return { type: 'PROJECT', projectId: scope.projectId }
  if (scope.kind === 'group') return { type: 'GROUP', groupId: scope.groupId }
  return { type: 'GENERAL', timestamp: OVERSEER_SUPERVISOR_CHAT_TIMESTAMP }
}

/**
 * Whether a group story could start from the queue: not done — by its status
 * or a latest run that succeeded — and no run of it live. Pure.
 */
export function groupStoryStartable(story: Pick<GroupStoryView, 'status' | 'latestRun'>): boolean {
  const run = story.latestRun
  if (story.status === 'done' || run?.status === 'succeeded') return false
  return !run || !isProcessRunActive(run)
}
