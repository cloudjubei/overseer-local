import { useCallback } from 'react'
import { chatRouteScope, useProjects } from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { getChatContextKey } from '@core/chats/chatKey'

/**
 * Where a chat's page is: under its project, or its group when the chat names
 * no project (or `prefer` is `group`). A chat of an owner's tools sits under
 * that owner, so the tools never open as a project.
 */
export function useChatPath(
  prefer: 'project' | 'group' = 'project',
): (context: ChatContext) => string | undefined {
  const { allProjects } = useProjects()
  return useCallback(
    (context: ChatContext) => {
      const named =
        prefer === 'group' && context.groupId
          ? { groupId: context.groupId }
          : context.projectId
            ? { projectId: context.projectId }
            : { groupId: context.groupId }
      const scope = chatRouteScope(named, allProjects)
      if (!scope) return undefined
      const key = encodeURIComponent(getChatContextKey(context))
      return scope.kind === 'group'
        ? `/groups/${scope.groupId}/chat/${key}`
        : `/projects/${scope.projectId}/chat/${key}`
    },
    [allProjects, prefer],
  )
}
