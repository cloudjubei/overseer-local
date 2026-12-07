import { useCallback } from 'react'
import type { WorkScope } from 'thefactory-tools/types'
import { useNavigate, useParams } from 'react-router-dom'
import type { ChatContext } from 'thefactory-ui/headless/api'
import {
  groupTicketPath,
  groupTicketRunPath,
  groupTicketsPath,
  useProjects,
} from 'thefactory-ui/headless'
import { GroupTicketPageScreen, GroupTicketsSplit } from 'thefactory-ui/web'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'
import GroupProcessRunView from '@ui/screens/GroupProcessRunView'
import { storyPathOf } from './ownerToolsRoutes'
import { useChatPath } from '@ui/hooks/useChatPath'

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
  const chatPath = useChatPath()
  const onBack = useCallback(() => navigate(groupTicketsPath(groupId ?? '')), [navigate, groupId])
  const onOpenTicket = useCallback(
    (key: string) => navigate(groupTicketPath(groupId ?? '', key)),
    [navigate, groupId],
  )
  const onOpenStory = useCallback(
    (groupStoryId: string) => navigate(`/groups/${groupId}/stories/${groupStoryId}`),
    [navigate, groupId],
  )
  const { allProjects } = useProjects()
  const onOpenPartStory = useCallback(
    (projectId: string, storyId: string) => navigate(storyPathOf(projectId, storyId, allProjects)),
    [navigate, allProjects],
  )
  const onOpenRun = useCallback(
    (_scope: WorkScope, runId: string, key?: string) =>
      navigate(groupTicketRunPath(groupId ?? '', key ?? ticketKey ?? '', runId)),
    [navigate, groupId, ticketKey],
  )
  const onOpenChat = useCallback(
    (context: ChatContext) => {
      const path = chatPath(context)
      if (path) navigate(path)
    },
    [navigate, chatPath],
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
