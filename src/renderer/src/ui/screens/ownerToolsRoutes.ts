import { toolsStoryPath, type ToolsOwner, type ToolsProjectLike } from 'thefactory-ui/headless'
import type { ProjectRoutes } from '@ui/components/shell/ProjectRoutesContext'

/** The owner's own path: a project's or a group's. Pure. */
export function ownerPath(owner: ToolsOwner): string {
  return 'projectId' in owner ? `/projects/${owner.projectId}` : `/groups/${owner.groupId}`
}

/** Where a tools project's screens lead: back to its owner's Tools tab, and its runs and chats inside the owner. Pure. */
export function ownerToolsRoutes(owner: ToolsOwner): ProjectRoutes {
  const base = ownerPath(owner)
  return {
    stories: () => `${base}/tools`,
    run: (_projectId, runId) => `${base}/process-runs/${runId}`,
    chat: (_projectId, contextKey) => `${base}/chat/${encodeURIComponent(contextKey)}`,
  }
}

function toolsOwnerOf(
  projectId: string,
  projects: readonly Pick<ToolsProjectLike, 'id' | 'toolsOf'>[],
): ToolsOwner | undefined {
  return projects.find((p) => p.id === projectId)?.toolsOf ?? undefined
}

/** Where a project's story opens: inside its owner when the project is tools. Pure. */
export function storyPathOf(
  projectId: string,
  storyId: string,
  projects: readonly Pick<ToolsProjectLike, 'id' | 'toolsOf'>[],
): string {
  const owner = toolsOwnerOf(projectId, projects)
  return owner ? toolsStoryPath(owner, storyId) : `/projects/${projectId}/stories/${storyId}`
}

/** Where a project's run opens: inside its owner when the project is tools. Pure. */
export function runPathOf(
  projectId: string,
  runId: string,
  projects: readonly Pick<ToolsProjectLike, 'id' | 'toolsOf'>[],
): string {
  const owner = toolsOwnerOf(projectId, projects)
  return `${owner ? ownerPath(owner) : `/projects/${projectId}`}/process-runs/${runId}`
}
