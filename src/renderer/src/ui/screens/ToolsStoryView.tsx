import { useMemo } from 'react'
import {
  ProjectsContext,
  StoriesProvider,
  useOwnerTools,
  useProjects,
  type ToolsOwner,
} from 'thefactory-ui/headless'
import { ProjectChip } from 'thefactory-ui/web'
import { ProjectRoutesContext } from '@ui/components/shell/ProjectRoutesContext'
import StoryDetailsView from './stories/StoryDetailsView'
import { ownerToolsRoutes } from './ownerToolsRoutes'

/**
 * One of a project's or a group's tools stories, opened inside its owner:
 * labelled with the owner's tools chip, and every link it offers stays under
 * the owner, so the tools never show as a project of their own.
 */
export default function ToolsStoryView({
  owner,
  storyId,
}: {
  owner: ToolsOwner
  storyId: string
}): React.JSX.Element | null {
  const projects = useProjects()
  const { toolsProject, label } = useOwnerTools(owner)
  const routes = useMemo(() => ownerToolsRoutes(owner), [owner])
  const scoped = useMemo(
    () =>
      toolsProject
        ? { ...projects, activeProjectId: toolsProject.id, activeProject: toolsProject }
        : undefined,
    [projects, toolsProject],
  )
  if (!scoped) return null
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-(--border-subtle) px-4 py-2">
        <ProjectChip label={label} tools nonActionable />
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <ProjectsContext.Provider value={scoped}>
          <StoriesProvider>
            <ProjectRoutesContext.Provider value={routes}>
              <StoryDetailsView storyId={storyId} />
            </ProjectRoutesContext.Provider>
          </StoriesProvider>
        </ProjectsContext.Provider>
      </div>
    </div>
  )
}
