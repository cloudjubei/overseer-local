import { useParams } from 'react-router-dom'
import { ProjectSearchView } from 'thefactory-ui/web'
import { useNavigateToResource } from '@ui/hooks/useNavigateToResource'

/**
 * A group's Search tab: its projects' files, stories, features and notes found
 * from one box, each result naming its project. A file opens in its project's Files.
 */
export default function GroupSearchView(): React.JSX.Element {
  const { groupId } = useParams<{ groupId: string }>()
  const navigateToResource = useNavigateToResource()
  return (
    <ProjectSearchView
      scope={groupId ? { kind: 'group', groupId } : undefined}
      onOpenResource={navigateToResource}
    />
  )
}
