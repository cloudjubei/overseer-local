import {
  ASSISTANT_NAV_DEF,
  EVIDENCE_REFERENCE_COPY,
  GROUP_TAB_DEFS,
  SHELL_TAB_DEFS,
  type ReportIssueProject,
} from 'thefactory-ui/headless'
import {
  REPORT_ISSUE_SCREEN_SEPARATOR,
  REPORT_ISSUE_SEGMENT_TABS,
} from './reportIssueScreenConstants'
import type {
  ReportIssueGroupLike,
  ReportIssueProjectLike,
  ReportIssueScreen,
} from './reportIssueScreenTypes'

const HOME = SHELL_TAB_DEFS.find((tab) => tab.key === 'stories')!.label
const GROUP_HOME = GROUP_TAB_DEFS.find((tab) => tab.key === 'home')!.label
const SETTINGS = SHELL_TAB_DEFS.find((tab) => tab.key === 'settings')!.label

function pathParts(pathname: string): string[] | null {
  try {
    return pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return null
  }
}

function tabLabel(
  defs: readonly { key: string; label: string }[],
  segment: string | undefined,
  home: string,
): string {
  const key = segment ? (REPORT_ISSUE_SEGMENT_TABS[segment] ?? segment) : undefined
  return defs.find((tab) => tab.key === key)?.label ?? home
}

/** A project as report mode offers it, by its shown title. Pure. */
export function reportIssueProjectOf(project: ReportIssueProjectLike): ReportIssueProject {
  return { id: project.id, title: project.overrides?.title ?? project.title }
}

/** The projects the review's Project picker offers. Pure. */
export function reportIssueProjectsOf(
  projects: readonly ReportIssueProjectLike[],
): ReportIssueProject[] {
  return projects.map(reportIssueProjectOf)
}

/**
 * Where report mode opens on this path: the project shown, when the screen is a project's, and
 * the screen by its tab's label (a group's prefixed with the group's title). Nothing for a path
 * that is no screen of the shell. Pure.
 */
export function reportIssueScreenOf(
  pathname: string,
  projects: readonly ReportIssueProjectLike[],
  groups: readonly ReportIssueGroupLike[],
): ReportIssueScreen {
  const parts = pathParts(pathname)
  if (!parts) return {}
  const [scope, id, segment] = parts
  if (scope === 'projects' && id) {
    const found = projects.find((project) => project.id === id)
    const screen =
      segment === 'evidence'
        ? EVIDENCE_REFERENCE_COPY.evidence
        : tabLabel(SHELL_TAB_DEFS, segment, HOME)
    return { ...(found ? { project: reportIssueProjectOf(found) } : {}), screen }
  }
  if (scope === 'groups' && id) {
    const group = groups.find((candidate) => candidate.id === id)
    const tab = tabLabel(GROUP_TAB_DEFS, segment, GROUP_HOME)
    return { screen: group ? [group.title, tab].join(REPORT_ISSUE_SCREEN_SEPARATOR) : tab }
  }
  if (scope === 'assistant') return { screen: ASSISTANT_NAV_DEF.label }
  if (scope === 'settings' && !id) return { screen: SETTINGS }
  return {}
}
