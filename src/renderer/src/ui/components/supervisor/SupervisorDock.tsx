import { ChatSidebarPanel, SupervisorDrawer } from 'thefactory-ui/web'
import type { UseScopeSupervisor } from '@ui/hooks/useScopeSupervisorTypes'
import { SUPERVISOR_DOCK_LABEL } from '@core/workQueue/scopeWorkConstants'

export type SupervisorDockProps = {
  scopeSupervisor: UseScopeSupervisor
  /** The project's or group's name, or the whole Overseer's, under the drawer's title. */
  scopeName: string
}

/**
 * A page's supervisor drawer, docked on the right in the container the docked
 * chat uses, while it is open; nothing while it is shut.
 */
export default function SupervisorDock({
  scopeSupervisor,
  scopeName,
}: SupervisorDockProps): React.JSX.Element | null {
  const { drawer } = scopeSupervisor
  if (!drawer.open) return null
  return (
    <ChatSidebarPanel collapsed={false} expandedAriaLabel={SUPERVISOR_DOCK_LABEL}>
      <SupervisorDrawer
        supervisor={scopeSupervisor.supervisor}
        queue={scopeSupervisor.queue}
        scopeName={scopeName}
        onClose={scopeSupervisor.closeDrawer}
        {...(drawer.tab ? { initialTab: drawer.tab } : {})}
        {...(drawer.highlightKey ? { highlightKey: drawer.highlightKey } : {})}
        onOpenRun={scopeSupervisor.onOpenRun}
        onOpenChat={scopeSupervisor.onOpenChat}
        onAnswer={scopeSupervisor.onAnswer}
        onOpenWork={scopeSupervisor.onOpenWork}
        links={scopeSupervisor.links}
        renderFallbackChip={scopeSupervisor.renderFallbackChip}
      />
    </ChatSidebarPanel>
  )
}
