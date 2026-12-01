import { useParams, useSearchParams } from 'react-router-dom'
import { DeploymentGroupScreen } from 'thefactory-ui/web'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'

const GROUP_RUN_PARAM = 'groupRun'

/**
 * A group's Deployment tab: each of its projects' deployments, confirmed one by
 * one, and the start of several at once. A past row opens at `?groupRun=`.
 */
export default function GroupDeploymentView() {
  const { groupId } = useParams<{ groupId: string }>()
  const [params, setParams] = useSearchParams()
  const groupRunId = params.get(GROUP_RUN_PARAM) ?? undefined
  if (!groupId) return null
  return (
    <div className="h-full min-h-0 overflow-auto">
      <DeploymentGroupScreen
        groupId={groupId}
        renderModelChip={(slot) => renderLaunchModelChip(slot, { type: 'GROUP', groupId })}
        {...(groupRunId ? { groupRunId } : {})}
        onOpenGroupRun={(id) => setParams({ [GROUP_RUN_PARAM]: id })}
        onBack={() => setParams({})}
      />
    </div>
  )
}
