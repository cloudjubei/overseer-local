import { describe, expect, it } from 'vitest'
import { reportIssueProjectsOf, reportIssueScreenOf } from './reportIssueScreen'

const PROJECTS = [
  { id: 'acme', title: 'Acme' },
  { id: 'tools', title: 'thefactory-tools', overrides: { title: 'Tools' } },
  { id: 'a b', title: 'Spaced' },
]
const GROUPS = [{ id: 'g1', title: 'TheFactory' }]

const of = (pathname: string): ReturnType<typeof reportIssueScreenOf> =>
  reportIssueScreenOf(pathname, PROJECTS, GROUPS)

describe('reportIssueScreenOf', () => {
  it.each([
    ['/projects/acme/stories', 'Home'],
    ['/projects/acme', 'Home'],
    ['/projects/acme/stories/s1', 'Home'],
    ['/projects/acme/chat/key', 'Chat'],
    ['/projects/acme/files/src/a.ts', 'Files'],
    ['/projects/acme/process-runs/r1', 'Processes'],
    ['/projects/acme/processes', 'Processes'],
    ['/projects/acme/evidence/e1', 'Evidence'],
    ['/projects/acme/tools/stories/t1', 'Tools'],
    ['/projects/acme/live-data', 'Live Data'],
    ['/projects/acme/unknown', 'Home'],
  ])('names a project screen %s as %s, with its project', (pathname, screen) => {
    expect(of(pathname)).toEqual({ project: { id: 'acme', title: 'Acme' }, screen })
  })

  it('names the project by its override title', () => {
    expect(of('/projects/tools/app').project).toEqual({ id: 'tools', title: 'Tools' })
  })

  it('reads a URL-encoded project id', () => {
    expect(of('/projects/a%20b/notes')).toEqual({
      project: { id: 'a b', title: 'Spaced' },
      screen: 'Notes',
    })
  })

  it('leaves the project out when it is not one of the projects', () => {
    expect(of('/projects/gone/git')).toEqual({ screen: 'Git' })
  })

  it.each([
    ['/groups/g1', 'TheFactory · Home'],
    ['/groups/g1/tickets/ZNR-1', 'TheFactory · Tickets'],
    ['/groups/g1/process-runs/r1', 'TheFactory · Processes'],
    ['/groups/g1/processes/r1', 'TheFactory · Processes'],
    ['/groups/g1/settings', 'TheFactory · Settings'],
    ['/groups/g1/nonsense', 'TheFactory · Home'],
    ['/groups/other/chat/key', 'Chat'],
  ])('names a group screen %s as %s, with no project', (pathname, screen) => {
    expect(of(pathname)).toEqual({ screen })
  })

  it.each([
    ['/assistant', 'Assistant'],
    ['/assistant/key', 'Assistant'],
    ['/settings', 'Settings'],
  ])('names the screens that are no scope’s: %s', (pathname, screen) => {
    expect(of(pathname)).toEqual({ screen })
  })

  it.each(['/', '/login', '/projects', '/groups', '/projects/%E0%A4%A'])(
    'names nothing for %s',
    (pathname) => {
      expect(of(pathname)).toEqual({})
    },
  )
})

describe('reportIssueProjectsOf', () => {
  it('lists every project by its shown title', () => {
    expect(reportIssueProjectsOf(PROJECTS)).toEqual([
      { id: 'acme', title: 'Acme' },
      { id: 'tools', title: 'Tools' },
      { id: 'a b', title: 'Spaced' },
    ])
  })
})
