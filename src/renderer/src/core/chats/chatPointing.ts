import type { AppNoteSource, AppPointingProject } from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { NON_POINTING_CHAT_TYPES } from './chatPointingConstants'
import type { ProjectAppMetadata } from './chatPointingTypes'

/** Whether a person can point at a page from this chat: every chat they write in, no run's. */
export function canPointFromChat(context: ChatContext): boolean {
  return !NON_POINTING_CHAT_TYPES.includes(context.type)
}

/** Whether a project has an app to point at: said so, or an app folder it has not turned off. */
export function projectHasApp(metadata: ProjectAppMetadata): boolean {
  return metadata?.hasApp === true || (metadata?.hasApp !== false && !!metadata?.appDir)
}

/**
 * The projects whose app or pages a chat can point at: a project's chat its own, a group chat
 * its group's, an Overseer chat every project. A group or Overseer chat lets the person choose.
 */
export function pointingProjects(
  context: ChatContext,
  projects: readonly AppPointingProject[],
  groupProjectIds: readonly string[],
): AppPointingProject[] {
  const byId = new Map(projects.map((project) => [project.id, project]))
  if (context.projectId)
    return [
      byId.get(context.projectId) ?? {
        id: context.projectId,
        title: context.projectId,
        hasApp: false,
      },
    ]
  if (context.groupId)
    return groupProjectIds.flatMap((id) => {
      const project = byId.get(id)
      return project ? [project] : []
    })
  return [...projects]
}

/** A website as a note's page: the address it shows. */
export function websitePointingSource(
  url: string | undefined,
  title: string | undefined,
): AppNoteSource {
  return { kind: 'website', ...(url ? { url } : {}), ...(title ? { title } : {}) }
}
