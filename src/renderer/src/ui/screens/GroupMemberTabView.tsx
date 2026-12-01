import type { ComponentType } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  GROUP_MEMBER_TAB_TEXT,
  projectTabBase,
  useMemberProject,
  useProjects,
  type MemberTabKey,
} from 'thefactory-ui/headless'
import {
  GroupMemberSwitch,
  GroupMemberTabListConnected,
  LoadingScreen,
  renderProjectIcon,
} from 'thefactory-ui/web'
import FilesView from '@ui/screens/FilesView'
import GitView from '@ui/screens/GitView'
import KnowledgeView from '@ui/screens/KnowledgeView'
import { useGroupMembers } from '@ui/screens/useGroupMembers'

const MEMBER_SCREENS: Record<MemberTabKey, ComponentType> = {
  files: FilesView,
  git: GitView,
  knowledge: KnowledgeView,
}

/**
 * A group's Files, Git or Knowledge tab: its members listed, each with one line
 * about it in this tab; a member opens its own project tab inside the group,
 * with a switch to hop between members or back to all of them.
 */
export default function GroupMemberTabView({
  tab,
}: {
  tab: MemberTabKey
}): React.JSX.Element | null {
  const { groupId, projectId } = useParams<{ groupId: string; projectId: string }>()
  const navigate = useNavigate()
  const members = useGroupMembers(groupId)
  const { projects } = useProjects()
  if (!groupId) return null

  const open = (memberId: string | undefined) =>
    navigate(
      memberId
        ? projectTabBase(tab, { projectId: memberId, groupId })
        : `/groups/${groupId}/${tab}`,
    )
  const iconOf = (id: string) =>
    renderProjectIcon(
      (projects.find((p) => p.id === id)?.metadata as { icon?: string } | undefined)?.icon,
    )

  if (!projectId) {
    return (
      <div className="h-full min-h-0 overflow-auto">
        <GroupMemberTabListConnected groupId={groupId} tab={tab} onOpen={open} iconOf={iconOf} />
      </div>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <GroupMemberSwitch members={members} projectId={projectId} onChange={open} />
      <div className="min-h-0 flex-1">
        <MemberScreen tab={tab} projectId={projectId} />
      </div>
    </div>
  )
}

function MemberScreen({
  tab,
  projectId,
}: {
  tab: MemberTabKey
  projectId: string
}): React.JSX.Element {
  const ready = useMemberProject(projectId)
  if (!ready) return <LoadingScreen label={GROUP_MEMBER_TAB_TEXT.loading} />
  const Screen = MEMBER_SCREENS[tab]
  return <Screen key={projectId} />
}
