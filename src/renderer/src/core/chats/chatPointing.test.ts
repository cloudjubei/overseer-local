import { describe, expect, it } from 'vitest'
import type { ChatContext } from 'thefactory-ui/headless/api'
import {
  projectHasApp,
  canPointFromChat,
  pointingProjects,
  websitePointingSource,
} from './chatPointing'

const PROJECTS = [
  { id: 'acme', title: 'Acme', hasApp: true },
  { id: 'tools', title: 'Tools', hasApp: false },
  { id: 'web', title: 'Web', hasApp: true },
]

describe('canPointFromChat', () => {
  it.each<ChatContext['type']>([
    'PROJECT',
    'PROJECT_TOPIC',
    'STORY',
    'FEATURE',
    'GROUP',
    'GROUP_TOPIC',
    'GROUP_STORY',
    'GENERAL',
  ])('lets a person point from a %s chat', (type) => {
    expect(canPointFromChat({ type })).toBe(true)
  })

  it.each<ChatContext['type']>([
    'AGENT_RUN_STORY',
    'AGENT_RUN_FEATURE',
    'AGENT_RUN_TASK',
    'GROUP_AGENT_RUN_TASK',
    'FEATURE_REQUEST',
  ])('never from a %s chat, which a run or a request writes', (type) => {
    expect(canPointFromChat({ type })).toBe(false)
  })
})

describe('pointingProjects', () => {
  it('is a project chat’s own project', () => {
    expect(pointingProjects({ type: 'STORY', projectId: 'tools' }, PROJECTS, [])).toEqual([
      { id: 'tools', title: 'Tools', hasApp: false },
    ])
  })

  it('names a project it does not know by its id', () => {
    expect(pointingProjects({ type: 'PROJECT', projectId: 'gone' }, PROJECTS, [])).toEqual([
      { id: 'gone', title: 'gone', hasApp: false },
    ])
  })

  it('is a group chat’s projects, in the group’s order, skipping ones it does not know', () => {
    expect(
      pointingProjects({ type: 'GROUP', groupId: 'g' }, PROJECTS, ['web', 'missing', 'acme']),
    ).toEqual([
      { id: 'web', title: 'Web', hasApp: true },
      { id: 'acme', title: 'Acme', hasApp: true },
    ])
  })

  it('is every project for an Overseer chat', () => {
    expect(pointingProjects({ type: 'GENERAL', timestamp: 't' }, PROJECTS, [])).toEqual(PROJECTS)
  })
})

describe('websitePointingSource', () => {
  it('is the website at the address shown', () => {
    expect(websitePointingSource('https://acme.dev', 'Acme')).toEqual({
      kind: 'website',
      url: 'https://acme.dev',
      title: 'Acme',
    })
  })

  it('is a website with no address before one opens', () => {
    expect(websitePointingSource(undefined, undefined)).toEqual({ kind: 'website' })
  })
})

describe('projectHasApp', () => {
  it('is a project that says it has an app', () => {
    expect(projectHasApp({ hasApp: true })).toBe(true)
  })

  it('is a project with an app folder it has not turned off', () => {
    expect(projectHasApp({ appDir: 'app' })).toBe(true)
    expect(projectHasApp({ hasApp: false, appDir: 'app' })).toBe(false)
  })

  it('is not a project that says nothing of an app', () => {
    expect(projectHasApp(undefined)).toBe(false)
    expect(projectHasApp({})).toBe(false)
  })
})
