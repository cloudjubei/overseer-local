import { describe, expect, it } from 'vitest'
import type { SupervisorAnswerView } from 'thefactory-ui/headless'

import {
  groupStoryStartable,
  scopeWorkEventConcerns,
  supervisorChatContext,
  supervisorResume,
} from './scopeWork'
import type { GroupStoryView } from 'thefactory-ui/headless'

describe('supervisorResume', () => {
  const ask = { parkedAt: 1733500000000 }
  const answer = (choice: string, label = 'Answer'): SupervisorAnswerView => ({
    choice,
    label,
    recommended: false,
  })

  it.each(['retry', 'update-base', 'approve', 'change-proof'])(
    'sends %s as it is, naming the stop it answers',
    (choice) => {
      expect(supervisorResume(ask, answer(choice))).toEqual({ choice, parkedAt: ask.parkedAt })
    },
  )

  it('sends a way a failed step offered as a retry naming it by its label', () => {
    expect(supervisorResume({ parkedAt: 42 }, answer('recover', 'Pin the old version'))).toEqual({
      choice: 'retry',
      parkedAt: 42,
      recovery: 'Pin the old version',
    })
  })

  it('sends nothing for delegate, which is answered on the run', () => {
    expect(supervisorResume(ask, answer('delegate'))).toBeUndefined()
  })

  it('sends the answer’s note with it', () => {
    expect(supervisorResume(ask, { ...answer('request-changes'), note: 'Drop the seam' })).toEqual({
      choice: 'request-changes',
      parkedAt: ask.parkedAt,
      note: 'Drop the seam',
    })
  })

  it('approves a sign-off the way its ready answer brings the work in, as the sign-off card does', () => {
    expect(
      supervisorResume(ask, { ...answer('approve', 'Approve and merge'), integration: 'merge' }),
    ).toEqual({ choice: 'approve', parkedAt: ask.parkedAt, integration: 'merge' })
  })
})

describe('scopeWorkEventConcerns', () => {
  const project1 = { kind: 'project', projectId: 'p1' } as const
  const group1 = { kind: 'group', groupId: 'g1' } as const

  it.each<[string, unknown]>([
    ['another project', { projectId: 'p9' }],
    ['a group', { groupId: 'g1' }],
    ['nothing', null],
  ])('lets the Overseer read again on an event naming %s', (_, data) => {
    expect(scopeWorkEventConcerns({ kind: 'overseer' }, [], data)).toBe(true)
  })

  it.each<[string, unknown, boolean]>([
    ['naming it', { projectId: 'p1' }, true],
    ['also naming it', { projectId: 'p2', alsoProjectIds: ['p1'] }, true],
    ['naming another project', { projectId: 'p2' }, false],
    ['naming only a group', { groupId: 'g1' }, false],
    ['naming nothing', { runId: 'r1' }, true],
  ])('reads an event %s as concerning a project: %s', (_, data, concerns) => {
    expect(scopeWorkEventConcerns(project1, [], data)).toBe(concerns)
  })

  it.each<[string, unknown, boolean]>([
    ['naming it', { groupId: 'g1' }, true],
    ['naming another group', { groupId: 'g2' }, false],
    ['naming a member project', { projectIds: ['p9', 'p2'] }, true],
    ['naming a project outside it', { projectId: 'p9' }, false],
    ['naming another group and a member', { groupId: 'g2', projectId: 'p2' }, true],
    ['naming nothing', undefined, true],
  ])('reads an event %s as concerning a group: %s', (_, data, concerns) => {
    expect(scopeWorkEventConcerns(group1, ['p1', 'p2'], data)).toBe(concerns)
  })
})

describe('supervisorChatContext', () => {
  it('is the project chat for a project', () => {
    expect(supervisorChatContext({ kind: 'project', projectId: 'p1' })).toEqual({
      type: 'PROJECT',
      projectId: 'p1',
    })
  })

  it('is the group chat for a group', () => {
    expect(supervisorChatContext({ kind: 'group', groupId: 'g1' })).toEqual({
      type: 'GROUP',
      groupId: 'g1',
    })
  })

  it("is the Overseer's fixed general chat for the Overseer", () => {
    expect(supervisorChatContext({ kind: 'overseer' })).toEqual({
      type: 'GENERAL',
      timestamp: 'supervisor',
    })
  })
})

describe('groupStoryStartable', () => {
  type Story = Pick<GroupStoryView, 'status' | 'latestRun'>
  const withRun = (status: string): Story['latestRun'] =>
    ({ status }) as unknown as Story['latestRun']

  it.each<[string, Story, boolean]>([
    ['one never run', {}, true],
    ['one pending in its status', { status: 'pending' }, true],
    ['one done in its status', { status: 'done' }, false],
    ['one whose latest run succeeded', { latestRun: withRun('succeeded') }, false],
    ['one whose latest run is running', { latestRun: withRun('running') }, false],
    ['one whose latest run is parked', { latestRun: withRun('parked') }, false],
    ['one whose latest run is pending', { latestRun: withRun('pending') }, false],
    ['one whose latest run failed', { latestRun: withRun('failed') }, true],
    ['one whose latest run was cancelled', { latestRun: withRun('cancelled') }, true],
  ])('reads %s as startable: %s', (_, story, startable) => {
    expect(groupStoryStartable(story)).toBe(startable)
  })
})
