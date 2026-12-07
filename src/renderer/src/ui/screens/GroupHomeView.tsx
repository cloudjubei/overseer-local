import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectsGroups } from 'thefactory-ui/headless'
import { useProjects } from 'thefactory-ui/headless'
import {
  GroupHome,
  GroupHomeConnected,
  SupervisorButton,
  type GroupHomeProjectCard,
} from 'thefactory-ui/web'
import SupervisorDock from '@ui/components/supervisor/SupervisorDock'
import { useScopeSupervisor } from '@ui/hooks/useScopeSupervisor'

/**
 * A project group's home: the shared `GroupHomeConnected`, with the group's
 * supervisor at its top right and docked on the right when open, with
 * web-specific data resolution + react-router navigation.
 */
export default function GroupHomeView(): React.JSX.Element {
  const { groups, activeGroupId } = useProjectsGroups()
  const { projects } = useProjects()
  const navigate = useNavigate()

  const group = groups.find((g) => g.id === activeGroupId)
  const groupId = group?.id
  const workScope = useMemo(
    () => (groupId ? { kind: 'group' as const, groupId } : undefined),
    [groupId],
  )
  const scopeSupervisor = useScopeSupervisor(workScope)
  if (!group) {
    return <GroupHome title="" projects={[]} onSelectProject={() => undefined} isMissing />
  }

  const memberProjects: GroupHomeProjectCard[] = group.projects
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is (typeof projects)[number] => Boolean(p))
    .map((p) => ({
      id: p.id,
      title: p.overrides?.title ?? p.title,
      description: p.overrides?.description ?? p.description,
      iconKey: (p.metadata as { icon?: string } | undefined)?.icon,
    }))

  return (
    <div className="flex h-full min-h-0 flex-row overflow-hidden">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="absolute right-4 top-4 z-10">
          <SupervisorButton
            supervisor={scopeSupervisor.supervisor}
            queue={scopeSupervisor.queue}
            open={scopeSupervisor.drawer.open}
            onToggle={scopeSupervisor.toggleDrawer}
          />
        </div>
        <GroupHomeConnected
          groupId={group.id}
          title={group.title}
          typeTag={`${group.type} group`}
          projects={memberProjects}
          onSelectProject={(p) => navigate(`/projects/${p.id}/stories`)}
        />
      </div>
      <SupervisorDock scopeSupervisor={scopeSupervisor} scopeName={group.title} />
    </div>
  )
}
