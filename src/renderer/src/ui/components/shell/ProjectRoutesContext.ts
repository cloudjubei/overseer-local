import { createContext, useContext } from 'react'

export type ProjectRoutes = {
  /** Where a project's stories list is. */
  stories: (projectId: string) => string
  /** Where one of a project's runs opens. */
  run: (projectId: string, runId: string) => string
  /** Where one of a project's chats opens. */
  chat: (projectId: string, contextKey: string) => string
}

const PROJECT_ROUTES: ProjectRoutes = {
  stories: (projectId) => `/projects/${projectId}/stories`,
  run: (projectId, runId) => `/projects/${projectId}/process-runs/${runId}`,
  chat: (projectId, contextKey) => `/projects/${projectId}/chat/${encodeURIComponent(contextKey)}`,
}

/**
 * Where a project's screens lead. A project's own routes by default; a tools
 * project's story is shown inside its owner, so its links stay under the owner.
 */
export const ProjectRoutesContext = createContext<ProjectRoutes>(PROJECT_ROUTES)

export function useProjectRoutes(): ProjectRoutes {
  return useContext(ProjectRoutesContext)
}
