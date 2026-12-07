import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { WorkScope } from 'thefactory-tools/types'
import {
  processRunPath,
  toolsRemoteSettingsPath,
  toolsStoryPath,
  type ToolsOwner,
} from 'thefactory-ui/headless'
import { OwnerToolsTabConnected } from 'thefactory-ui/web'
import ToolsView from './ToolsView'

/**
 * A project's or a group's Tools tab: the owner's tools beside the agent
 * tools once it has some. Its stories and runs open inside the owner.
 */
export default function OwnerToolsTabView({ owner }: { owner: ToolsOwner }): React.JSX.Element {
  const navigate = useNavigate()
  const onOpenStory = useCallback(
    (_toolsProjectId: string, storyId: string) => navigate(toolsStoryPath(owner, storyId)),
    [navigate, owner],
  )
  const onSelectRun = useCallback(
    (runId: string, scope: WorkScope) => navigate(processRunPath(scope, runId)),
    [navigate],
  )
  const onOpenRemoteSettings = useCallback(
    () => navigate(toolsRemoteSettingsPath(owner)),
    [navigate, owner],
  )
  return (
    <OwnerToolsTabConnected
      owner={owner}
      agentTools={<ToolsView />}
      onOpenStory={onOpenStory}
      onSelectRun={onSelectRun}
      onOpenRemoteSettings={onOpenRemoteSettings}
    />
  )
}
