import type { ReportIssueProject } from 'thefactory-ui/headless'

/** A project as the shell lists it, its shown title an override's when set. */
export type ReportIssueProjectLike = {
  id: string
  title: string
  overrides?: { title?: string | null } | null
}

/** A group as the shell lists it. */
export type ReportIssueGroupLike = { id: string; title: string }

/** Where report mode opens: the project shown, if any, and the screen as its bar names it. */
export type ReportIssueScreen = {
  project?: ReportIssueProject
  screen?: string
}
