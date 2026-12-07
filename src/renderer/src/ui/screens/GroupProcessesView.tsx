import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { WorkScope } from 'thefactory-tools/types'
import {
  RUN_CHAT_PLACEHOLDER,
  RUN_CHAT_TITLE,
  processRunPath,
  useWorkLaunchAgent,
  type ProcessNodeRunRef,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { ProcessGroupRunsView } from 'thefactory-ui/web'
import { getChatContext } from '@core/chats/chatKey'
import ChatBodyForContext from '@ui/components/chat/ChatBodyForContext'
import ChatPanelBody from '@ui/components/chat/ChatPanelBody'
import {
  renderLaunchModelChip,
  renderRunModelChip,
} from '@ui/components/agents/RunModelChipConnected'
import { useChatPath } from '@ui/hooks/useChatPath'

/**
 * A group's Processes tab: its group runs, each one piece of work carried
 * across several of its projects, and Start a run for any process the group
 * runs as a whole, its run opening under the group. Thin by design — the screen lives in
 * `thefactory-ui`; this supplies the group and the host navigations. A project's own pipeline opens inside it, its leaf chats too.
 */
export default function GroupProcessesView(): React.JSX.Element | null {
  const { groupId, groupRunId } = useParams<{ groupId: string; groupRunId: string }>()
  const navigate = useNavigate()
  const chatPath = useChatPath()

  const { chatRunner, chatAgent } = useWorkLaunchAgent()

  const onOpenRun = useCallback(
    (runId: string, scope: WorkScope) => navigate(processRunPath(scope, runId)),
    [navigate],
  )

  const onSelectGroupRun = useCallback(
    (id: string) => {
      if (groupId) navigate(`/groups/${groupId}/processes/${id}`)
    },
    [navigate, groupId],
  )

  const renderAgentRun = useCallback((ref: ProcessNodeRunRef, onBack: () => void) => {
    const context = chatContextOf(ref.chatContextId)
    return context ? <ChatBodyForContext context={context} onBackToPipeline={onBack} /> : null
  }, [])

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

  const onOpenChat = useCallback(
    (context: ChatContext) => {
      const path = chatPath(context)
      if (path) navigate(path)
    },
    [navigate, chatPath],
  )

  const onOpenAgentRun = useCallback(
    (ref: ProcessNodeRunRef) => {
      const context = chatContextOf(ref.chatContextId)
      if (context) onOpenChat(context)
    },
    [onOpenChat],
  )

  if (!groupId) return null
  return (
    <ProcessGroupRunsView
      groupId={groupId}
      {...(groupRunId ? { selectedGroupRunId: groupRunId } : {})}
      onSelectGroupRun={onSelectGroupRun}
      onOpenAgentRun={onOpenAgentRun}
      renderAgentRun={renderAgentRun}
      onOpenChat={onOpenChat}
      renderChat={renderChat}
      renderModelChip={renderRunModelChip}
      launch={{
        chatRunner,
        agent: chatAgent,
        renderModelChip: (slot) => renderLaunchModelChip(slot, { type: 'GROUP', groupId }),
      }}
      onOpenRun={onOpenRun}
    />
  )
}

function chatContextOf(key: string | undefined): ChatContext | undefined {
  if (!key) return undefined
  try {
    return getChatContext(key) ?? undefined
  } catch {
    return undefined
  }
}
