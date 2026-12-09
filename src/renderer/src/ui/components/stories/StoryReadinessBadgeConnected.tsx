import { useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  storyReadinessView,
  useResolveResourceNav,
  useStoryReadinessFix,
} from 'thefactory-ui/headless'
import type { GetStoryResponse } from 'thefactory-ui/headless/api'
import { StoryReadinessBadge, useToast } from 'thefactory-ui/web'
import { useNavigateToResource } from '@ui/hooks/useNavigateToResource'
import { STORY_CHAT_OPEN_STATE_KEY } from './storyChatOpenConstants'

export type StoryReadinessBadgeConnectedProps = {
  projectId: string
  story: GetStoryResponse
  /** Open the story's chat docked here; absent, its page opens with the chat docked. */
  onOpenChat?: () => void
}

/**
 * A story's readiness badge; a feature's problem opens that feature on the
 * story's page, and "Fix these" opens the story's chat at once while its
 * agent is started on what the story lacks, an error toast if refused.
 */
export default function StoryReadinessBadgeConnected({
  projectId,
  story,
  onOpenChat,
}: StoryReadinessBadgeConnectedProps): React.JSX.Element {
  const navigateToResource = useNavigateToResource()
  const resolve = useResolveResourceNav()
  const navigate = useNavigate()
  const { toast } = useToast()
  const view = useMemo(() => storyReadinessView(story), [story])
  const openStoryPageChat = useCallback(() => {
    const nav = resolve({ kind: 'story', projectId, storyId: story.id })
    if (nav.type === 'path') navigate(nav.path, { state: { [STORY_CHAT_OPEN_STATE_KEY]: true } })
  }, [navigate, projectId, resolve, story.id])
  const onError = useCallback(
    (message: string) => toast({ variant: 'error', title: message }),
    [toast],
  )
  const onFix = useStoryReadinessFix(projectId, story.id, {
    onOpen: onOpenChat ?? openStoryPageChat,
    onError,
  })
  return (
    <StoryReadinessBadge
      view={view}
      onOpenFeature={(featureId) =>
        navigateToResource({ kind: 'feature', projectId, storyId: story.id, featureId })
      }
      onFix={onFix}
    />
  )
}
