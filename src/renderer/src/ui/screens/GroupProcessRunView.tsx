import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  RUN_CHAT_PLACEHOLDER,
  RUN_CHAT_TITLE,
  type ProcessNodeRunRef,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { ProcessPipeline } from 'thefactory-ui/web'
import { getChatContext, getChatContextKey } from '@core/chats/chatKey'
import ChatBodyForContext from '@ui/components/chat/ChatBodyForContext'
import ChatPanelBody from '@ui/components/chat/ChatPanelBody'
import { renderRunModelChip } from '@ui/components/agents/RunModelChipConnected'
import { useNavigateToGroupRun } from '@ui/hooks/useNavigateToGroupRun'

/**
 * A run the group owns, on its own page inside the group: the same pipeline a
 * project's run opens on, its chat — a topic of the group's — docked beside it.
 */
export default function GroupProcessRunView(): React.JSX.Element | null {
  const { groupId, processRunId } = useParams<{ groupId: string; processRunId: string }>()
  const navigate = useNavigate()
  const navigateToGroupRun = useNavigateToGroupRun()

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
      const key = encodeURIComponent(getChatContextKey(context))
      if (context.groupId) navigate(`/groups/${context.groupId}/chat/${key}`)
      else if (context.projectId) navigate(`/projects/${context.projectId}/chat/${key}`)
    },
    [navigate],
  )

  const onOpenAgentRun = useCallback(
    (ref: ProcessNodeRunRef) => {
      const context = chatContextOf(ref.chatContextId)
      if (context) onOpenChat(context)
    },
    [onOpenChat],
  )

  if (!groupId || !processRunId) return null
  return (
    <ProcessPipeline
      key={processRunId}
      runId={processRunId}
      onOpenAgentRun={onOpenAgentRun}
      renderAgentRun={renderAgentRun}
      onOpenChat={onOpenChat}
      renderChat={renderChat}
      renderModelChip={renderRunModelChip}
      onOpenGroupRun={navigateToGroupRun}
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
