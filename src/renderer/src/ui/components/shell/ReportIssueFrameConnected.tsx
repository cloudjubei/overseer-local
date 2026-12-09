import { useCallback, useMemo, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useProjects, useProjectsGroups } from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { CommandMenu, ReportIssueFrame, useReportIssueApi } from 'thefactory-ui/web'
import { assistantPath } from '@core/chats/assistantPath'
import { reportIssueProjectsOf, reportIssueScreenOf } from '@core/reportIssue/reportIssueScreen'

/**
 * Report an issue around the signed-in shell: the shortcut and the command menu open report mode
 * over the screen shown, naming its project, screen and route; Open in Assistant opens the
 * report's new Assistant chat on its page. Pick, Mark, Capture and Record go through the window's
 * own capture (`window.windowCapture`) and display-media handler, which the frame finds itself.
 */
export default function ReportIssueFrameConnected({
  children,
}: {
  children: ReactNode
}): React.JSX.Element {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { projects } = useProjects()
  const { groups } = useProjectsGroups()
  const where = useMemo(
    () => reportIssueScreenOf(pathname, projects, groups),
    [pathname, projects, groups],
  )
  const options = useMemo(() => reportIssueProjectsOf(projects), [projects])
  const onOpenChat = useCallback(
    (context: ChatContext) => navigate(assistantPath(context)),
    [navigate],
  )
  return (
    <ReportIssueFrame
      onOpenChat={onOpenChat}
      projects={options}
      path={`${pathname}${search}`}
      {...(where.project ? { project: where.project } : {})}
      {...(where.screen !== undefined ? { screen: where.screen } : {})}
      className="h-full w-full"
    >
      {children}
    </ReportIssueFrame>
  )
}

/** The command menu, offering Report an issue inside report mode's frame. */
export function ReportIssueCommandMenu(): React.JSX.Element {
  const report = useReportIssueApi()
  return <CommandMenu {...(report ? { onReportIssue: report.open } : {})} />
}
