import { useCallback, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toolsStoryPath, useProjectsGroups } from 'thefactory-ui/headless'
import { GroupStoriesScreen, QueueChip, SupervisorButton } from 'thefactory-ui/web'
import { groupStoryStartable } from '@core/workQueue/scopeWork'
import SupervisorDock from '@ui/components/supervisor/SupervisorDock'
import { useScopeSupervisor } from '@ui/hooks/useScopeSupervisor'
import { useGroupMembers } from './useGroupMembers'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'

/**
 * A group's Stories tab: its group stories — a feature across several of its
 * projects, one story each — and New / Run from a row, each row's place in the
 * group's queue, and the group's supervisor beside New group story, docked on
 * the right when open. The screen lives in `thefactory-ui`; this supplies the
 * group, its projects and the navigations.
 */
export default function GroupStoriesView(): React.JSX.Element | null {
  const { groupId } = useParams<{ groupId: string }>()
  const navigate = useNavigate()
  const members = useGroupMembers(groupId)
  const { groups } = useProjectsGroups()
  const workScope = useMemo(
    () => (groupId ? { kind: 'group' as const, groupId } : undefined),
    [groupId],
  )
  const scopeSupervisor = useScopeSupervisor(workScope)
  const onOpenStory = useCallback(
    (groupStoryId: string) => navigate(`/groups/${groupId}/stories/${groupStoryId}`),
    [navigate, groupId],
  )
  const onOpenRun = useCallback(
    (groupRunId: string) => navigate(`/groups/${groupId}/processes/${groupRunId}`),
    [navigate, groupId],
  )
  const onOpenToolsStory = useCallback(
    (_toolsProjectId: string, storyId: string) =>
      navigate(toolsStoryPath({ groupId: groupId ?? '' }, storyId)),
    [navigate, groupId],
  )
  if (!groupId) return null
  return (
    <div className="flex h-full min-h-0 flex-row overflow-hidden">
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <GroupStoriesScreen
          groupId={groupId}
          members={members}
          onOpenStory={onOpenStory}
          onOpenRun={onOpenRun}
          onOpenToolsStory={onOpenToolsStory}
          renderModelChip={(slot) => renderLaunchModelChip(slot, { type: 'GROUP', groupId })}
          headerAction={
            <SupervisorButton
              supervisor={scopeSupervisor.supervisor}
              queue={scopeSupervisor.queue}
              open={scopeSupervisor.drawer.open}
              onToggle={scopeSupervisor.toggleDrawer}
            />
          }
          renderRowChip={(story) => (
            <QueueChip
              queue={scopeSupervisor.queue}
              entry={{ kind: 'groupStory', groupId, groupStoryId: story.id }}
              startable={groupStoryStartable(story)}
              onOpenQueue={scopeSupervisor.openQueue}
            />
          )}
        />
      </div>
      <SupervisorDock
        scopeSupervisor={scopeSupervisor}
        scopeName={groups.find((g) => g.id === groupId)?.title ?? groupId}
      />
    </div>
  )
}
