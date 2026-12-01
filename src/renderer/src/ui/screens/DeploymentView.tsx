import { useParams, useSearchParams } from 'react-router-dom'
import { DeploymentProjectScreen } from 'thefactory-ui/web'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'

const RUN_PARAM = 'run'

/**
 * A project's Deployment tab: its recipe, the deployment going on and the ones
 * before. The screen lives in `thefactory-ui`; this supplies the project, the
 * model chip and the navigation — a past row opens at `?run=`.
 */
export default function DeploymentView() {
  const { projectId } = useParams<{ projectId: string }>()
  const [params, setParams] = useSearchParams()
  const runId = params.get(RUN_PARAM) ?? undefined
  if (!projectId) return null
  return (
    <div className="h-full min-h-0 overflow-auto">
      <DeploymentProjectScreen
        projectId={projectId}
        renderModelChip={(slot) => renderLaunchModelChip(slot, { type: 'PROJECT', projectId })}
        {...(runId ? { runId } : {})}
        onOpenRun={(id) => setParams({ [RUN_PARAM]: id })}
        onBack={() => setParams({})}
      />
    </div>
  )
}
