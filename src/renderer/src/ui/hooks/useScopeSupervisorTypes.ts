import type { ReactNode } from 'react'
import type { WorkScope } from 'thefactory-tools/types'
import type {
  LaunchModelChipSlot,
  SupervisorAnswerView,
  SupervisorAskView,
  UseSupervisor,
  UseWorkQueue,
  WorkQueueRowView,
} from 'thefactory-ui/headless'
import type { ManagerCardLinks } from 'thefactory-ui/web'
import type { ScopeSupervisorDrawerState } from '@core/workQueue/scopeWorkTypes'

export type UseScopeSupervisor = {
  /** The page's one queue hook, for the button, the drawer and every row's queue chip. */
  queue: UseWorkQueue
  /** The page's one supervisor hook, its answered asks gone at once. */
  supervisor: UseSupervisor
  drawer: ScopeSupervisorDrawerState
  /** The page's docked chat, collapsed while the drawer is open; expanding it closes the drawer. */
  dockedChat: { collapsed: boolean; onCollapsedChange: (next: boolean) => void }
  toggleDrawer: () => void
  closeDrawer: () => void
  /** Open the drawer's Queue tab with this entry outlined. */
  openQueue: (entryKey: string) => void
  onOpenRun: (runId: string, scope: WorkScope) => void
  onOpenChat: () => void
  onAnswer: (ask: SupervisorAskView, answer: SupervisorAnswerView) => void
  onOpenWork: (row: WorkQueueRowView) => void
  links: ManagerCardLinks
  renderFallbackChip: (slot: LaunchModelChipSlot) => ReactNode
}
