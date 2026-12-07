import type { GetStoryResponse } from 'thefactory-ui/headless/api'
import { QueueChip } from 'thefactory-ui/web'
import type { UseScopeSupervisor } from '@ui/hooks/useScopeSupervisorTypes'
import StoryReadinessBadgeConnected from './StoryReadinessBadgeConnected'

export type StoryWorkChipsProps = {
  projectId: string
  story: GetStoryResponse
  /** A run of the story is live. */
  running: boolean
  scopeSupervisor: Pick<UseScopeSupervisor, 'queue' | 'openQueue'>
  className?: string
}

/**
 * A story row's or card's readiness badge, left out once it is done, beside
 * its place in the project's queue. A click on either never reaches the row.
 */
export default function StoryWorkChips({
  projectId,
  story,
  running,
  scopeSupervisor,
  className = '',
}: StoryWorkChipsProps): React.JSX.Element {
  const done = story.status === 'done'
  return (
    <div
      className={`no-drag flex flex-wrap items-center gap-1.5 ${className}`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {done ? null : <StoryReadinessBadgeConnected projectId={projectId} story={story} />}
      <QueueChip
        queue={scopeSupervisor.queue}
        entry={{ kind: 'story', projectId, storyId: story.id }}
        startable={!done && !running}
        onOpenQueue={scopeSupervisor.openQueue}
      />
    </div>
  )
}
