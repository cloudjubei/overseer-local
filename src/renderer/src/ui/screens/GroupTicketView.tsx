import { useCallback } from 'react'
import type { WorkScope } from 'thefactory-tools/types'
import { useNavigate, useParams } from 'react-router-dom'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { groupTicketPath, groupTicketRunPath, groupTicketsPath } from 'thefactory-ui/headless'
import { GroupTicketPageScreen, GroupTicketsSplit } from 'thefactory-ui/web'
import { getChatContextKey } from '@core/chats/chatKey'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'
import GroupProcessRunView from '@ui/screens/GroupProcessRunView'

/**
 * A ticket opened from the group's Tickets tab — its page, or a run opened from
 * its row or page — with the tab's tickets in a sidebar beside it. Back in the
 * sidebar, or the Back bar over the ticket in a window too narrow for the
 * sidebar, goes to the whole Tickets list.
 */
export default function GroupTicketView(): React.JSX.Element | null {
  const { groupId, ticketKey, processRunId } = useParams<{
    groupId: string
    ticketKey: string
    processRunId: string
  }>()
  const navigate = useNavigate()
  const onBack = useCallback(() => navigate(groupTicketsPath(groupId ?? '')), [navigate, groupId])
  const onOpenTicket = useCallback(
    (key: string) => navigate(groupTicketPath(groupId ?? '', key)),
    [navigate, groupId],
  )
  const onOpenStory = useCallback(
    (groupStoryId: string) => navigate(`/groups/${groupId}/stories/${groupStoryId}`),
    [navigate, groupId],
  )
  const onOpenPartStory = useCallback(
    (projectId: string, storyId: string) => navigate(`/projects/${projectId}/stories/${storyId}`),
    [navigate],
  )
  const onOpenRun = useCallback(
    (_scope: WorkScope, runId: string, key?: string) =>
      navigate(groupTicketRunPath(groupId ?? '', key ?? ticketKey ?? '', runId)),
    [navigate, groupId, ticketKey],
  )
  const onOpenChat = useCallback(
    (context: ChatContext) => {
      const key = encodeURIComponent(getChatContextKey(context))
      if (context.projectId) navigate(`/projects/${context.projectId}/chat/${key}`)
      else if (context.groupId) navigate(`/groups/${context.groupId}/chat/${key}`)
    },
    [navigate],
  )
  if (!groupId || !ticketKey) return null
  return (
    <GroupTicketsSplit
      groupId={groupId}
      activeKey={ticketKey}
      onBack={onBack}
      onOpen={onOpenTicket}
      onOpenStory={onOpenStory}
      onOpenRun={onOpenRun}
      onOpenChat={onOpenChat}
      narrowBack
    >
      {processRunId ? (
        <GroupProcessRunView />
      ) : (
        <div className="h-full min-h-0 overflow-auto">
          <GroupTicketPageScreen
            key={ticketKey}
            groupId={groupId}
            ticketKey={ticketKey}
            onOpenStory={onOpenStory}
            onOpenPartStory={onOpenPartStory}
            onOpenRun={onOpenRun}
            onOpenChat={onOpenChat}
            renderModelChip={(slot) => renderLaunchModelChip(slot, { type: 'GROUP', groupId })}
          />
        </div>
      )}
    </GroupTicketsSplit>
  )
}
