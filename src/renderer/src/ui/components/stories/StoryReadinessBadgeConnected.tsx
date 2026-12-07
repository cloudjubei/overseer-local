import { useMemo } from 'react'
import { storyReadinessView } from 'thefactory-ui/headless'
import type { GetStoryResponse } from 'thefactory-ui/headless/api'
import { StoryReadinessBadge } from 'thefactory-ui/web'
import { useNavigateToResource } from '@ui/hooks/useNavigateToResource'

export type StoryReadinessBadgeConnectedProps = {
  projectId: string
  story: GetStoryResponse
}

/** A story's readiness badge; a feature's problem opens that feature on the story's page. */
export default function StoryReadinessBadgeConnected({
  projectId,
  story,
}: StoryReadinessBadgeConnectedProps): React.JSX.Element {
  const navigateToResource = useNavigateToResource()
  const view = useMemo(() => storyReadinessView(story), [story])
  return (
    <StoryReadinessBadge
      view={view}
      onOpenFeature={(featureId) =>
        navigateToResource({ kind: 'feature', projectId, storyId: story.id, featureId })
      }
    />
  )
}
