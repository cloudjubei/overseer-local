import { useCallback } from 'react'
import type { WorkScope } from 'thefactory-tools/types'
import { useNavigate } from 'react-router-dom'
import {
  RUN_CHAT_PLACEHOLDER,
  RUN_CHAT_TITLE,
  useProjectWorkLaunch,
  type ProcessNodeRunRef,
  processRunPath,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { getChatContext, getChatContextKey } from '@core/chats/chatKey'
import { ProcessRunsView } from 'thefactory-ui/web'
import ChatBodyForContext from '@ui/components/chat/ChatBodyForContext'
import ChatPanelBody from '@ui/components/chat/ChatPanelBody'
import {
  renderLaunchModelChip,
  renderRunModelChip,
} from '@ui/components/agents/RunModelChipConnected'
import { useNavigateToGroupRun } from '@ui/hooks/useNavigateToGroupRun'

export type ProcessesTabProps = {
  projectId: string | undefined
  /** The run whose pipeline fills the detail pane, from `/process-runs/:id`. */
  selectedRunId?: string
}

/**
 * The Processes tab. Thin by design: the master/detail screen lives in
 * `thefactory-ui`; this wrapper supplies the project and the host navigations —
 * selecting a run, opening a leaf's chat, and the cog to the process blueprints
 * (Settings → Processes).
 */
export default function ProcessesTab({
  projectId,
  selectedRunId,
}: ProcessesTabProps): React.JSX.Element | null {
  const navigate = useNavigate()
  const navigateToGroupRun = useNavigateToGroupRun()

  const onSelectRun = useCallback(
    (runId: string, scope: WorkScope) => {
      navigate(processRunPath(scope, runId))
    },
    [navigate],
  )

  const onOpenSettings = useCallback(() => {
    if (!projectId) return
    navigate(`/projects/${projectId}/settings?tab=processes`)
  }, [navigate, projectId])

  // A LEAF opens INSIDE the pipeline, not in the Chat tab: the pipeline draws
  // the "‹ Pipeline" head (and, for a verify attempt, its small sign-off) and
  // this renders the run's chat below it. `onBack` is handed to the chat so its
  // own "Back to pipeline" buttons return to the spine too. `onOpenAgentRun`
  // stays as the route fallback.
  const renderAgentRun = useCallback((ref: ProcessNodeRunRef, onBack: () => void) => {
    if (!ref.chatContextId) return null
    let context: ChatContext | null = null
    try {
      context = getChatContext(ref.chatContextId) ?? null
    } catch {
      context = null
    }
    if (!context) return null
    return <ChatBodyForContext context={context} onBackToPipeline={onBack} />
  }, [])

  const onOpenAgentRun = useCallback(
    (ref: ProcessNodeRunRef) => {
      if (!projectId || !ref.chatContextId) return
      navigate(`/projects/${projectId}/chat/${encodeURIComponent(ref.chatContextId)}`)
    },
    [navigate, projectId],
  )

  // The run's own chat, docked beside the run like a story's chat (a sheet on small screens).
  const renderChat = useCallback(
    (context: ChatContext, onClose: () => void) => (
      <ChatPanelBody
        context={context}
        onCollapse={onClose}
        dockedLabel={RUN_CHAT_TITLE}
        inputProps={{ autoFocus: true, placeholder: RUN_CHAT_PLACEHOLDER }}
      />
    ),
    [],
  )

  // Where a waiting agent's ask went when it was handed to another agent: the
  // chat opens in the Chat tab, like any other chat.
  const onOpenChat = useCallback(
    (context: ChatContext) => {
      if (!projectId) return
      navigate(`/projects/${projectId}/chat/${encodeURIComponent(getChatContextKey(context))}`)
    },
    [navigate, projectId],
  )

  const workLaunch = useProjectWorkLaunch(projectId)

  if (!projectId) return null

  return (
    <ProcessRunsView
      projectId={projectId}
      {...(selectedRunId ? { selectedRunId } : {})}
      onSelectRun={onSelectRun}
      onOpenSettings={onOpenSettings}
      onOpenAgentRun={onOpenAgentRun}
      renderAgentRun={renderAgentRun}
      onOpenChat={onOpenChat}
      renderChat={renderChat}
      renderModelChip={renderRunModelChip}
      launch={{
        chatRunner: workLaunch.chatRunner,
        agent: workLaunch.chatAgent,
        renderModelChip: (slot) => renderLaunchModelChip(slot, { type: 'PROJECT', projectId }),
      }}
      onOpenGroupRun={navigateToGroupRun}
    />
  )
}
