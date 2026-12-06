import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent, ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAppSettings } from 'thefactory-ui/headless'
import { prefetchProjectStories, useProjects, useRequestLeave } from 'thefactory-ui/headless'
import { useProjectsGroups, type ProjectsGroup } from 'thefactory-ui/headless'
import { useSeedActivities } from 'thefactory-ui/headless'
import {
  scopeBadgeIndicator,
  useBadgeCounts,
  type ScopeBadgeState,
} from '@core/notifications/useBadgeCounts'
import type { BadgeColor, BadgeColorCategory } from '@core/types/settings'
import { Button, NavIndicator, renderProjectIcon, useChatsSeen } from 'thefactory-ui/web'
import {
  IconChevronDown,
  IconChevronRight,
  IconCollection,
  IconFolder,
  IconFolderOpen,
  IconMenu,
} from 'thefactory-ui/web/icons'
import {
  ASSISTANT_NAV_DEF,
  GROUP_TAB_DEFS,
  groupShowsTab,
  SHELL_TAB_DEFS,
  projectShowsShellTab,
  shellTabForProject,
  type ShellTabProjectFlags,
  groupTabIndicator,
  groupTabToProjectTab,
  inkBadgeLook,
  navRowTitle,
  projectTabToGroupTab,
  settingsNavIndicator,
  shellTabIndicator,
  splitGroupsAndProjects,
  useAssistantConversations,
  useDeploymentNeedsYouCount,
  useStoredSignInsExpired,
  type GroupTabKey,
  type InkBadgeLook,
  type NavRowIndicator,
  type ShellTabKey,
} from 'thefactory-ui/headless'
import { navIcon } from './navIcons'
import ProjectManagerModal from '@ui/components/projects/ProjectManagerModal'
import { assistantPath } from '@core/chats/assistantPath'
import { usePagePointing } from './pagePointing'

type Props = {
  projectId?: string
  /** Active per-project shell tab. Only used when `projectId` is set. */
  activeTab?: ShellTabKey
  activeGroupId?: string
  /** Active per-group tab. Only used when `activeGroupId` is set. */
  activeGroupTab?: GroupTabKey
  /** The Assistant page is on screen. */
  assistantActive?: boolean
  /** The app-wide Settings page is on screen. */
  globalSettingsActive?: boolean
}

const COLLAPSED_PX = 64
const EXPANDED_PX = 248

type BadgeColors = Readonly<Record<BadgeColorCategory, BadgeColor>>

const FOCUSABLE_ROW_SELECTOR = '[data-sidebar-row]'

const DND_PROJECT_MIME = 'application/x-thefactory-sidebar-project'

/**
 * Left navigation rail — collapsible, with keyboard nav, drag-reorder of
 * projects within their MAIN group, per-category notification badges, project
 * icons, and group icons.
 *
 * Desktop is big-screen only, so this is the big-screen rail that mirrors
 * web's `Sidebar` without web's narrow-viewport drawer behaviour.
 *
 * When collapsed, the Projects section shows ONLY the currently active
 * project (or active group) — every other row is hidden so the rail stays
 * scannable at a glance.
 */
export default function Sidebar({
  projectId,
  activeTab,
  activeGroupId,
  activeGroupTab,
  assistantActive = false,
  globalSettingsActive = false,
}: Props): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const { settings, setUserPreferences } = useAppSettings()
  const userCollapsed = settings.userPreferences.sidebarCollapsed === true
  const pointing = usePagePointing()
  const collapsed = userCollapsed || pointing
  const { projects, activeProjectId: chosenProjectId } = useProjects()
  const activeProjectId = projectId ?? chosenProjectId
  const requestLeave = useRequestLeave()
  const { groups, reorderProject } = useProjectsGroups()
  const { counts, markAppOpened, getProjectBadgeState, getGroupBadgeState, getGroupChatBadge } =
    useBadgeCounts()
  const badgeColors = settings.notifications.badgeColors
  const { badgeMode, badgeStyle, badgeMotion } = settings.userPreferences
  const badgeLook = useMemo(
    () => inkBadgeLook({ badgeMode, badgeStyle, badgeMotion }),
    [badgeMode, badgeStyle, badgeMotion],
  )
  const { indicator: assistantIndicator } = useAssistantConversations(useChatsSeen())
  const expiredSignIns = useStoredSignInsExpired()
  const settingsIndicator = settingsNavIndicator(expiredSignIns)
  const deploymentScope = useMemo(
    () =>
      activeGroupId
        ? (groups.find((g) => g.id === activeGroupId)?.projects ?? [])
        : projectId
          ? [projectId]
          : [],
    [activeGroupId, groups, projectId],
  )
  const deploymentsWaiting = useDeploymentNeedsYouCount(deploymentScope)
  const settingsSearch = expiredSignIns.length > 0 ? '?tab=llms' : ''
  const groupRollup = (g: ProjectsGroup, open: boolean): ScopeBadgeState =>
    getGroupBadgeState(g.id, g.type === 'SCOPE' || open ? [] : g.projects)

  // Stamp the app tab "seen" while the user is on it (on open + when a run settles as they watch),
  // so the unseen-results badge clears + stays cleared.
  const onAppTab = activeTab === 'app' && !activeGroupId
  useEffect(() => {
    if (onAppTab) markAppOpened()
  }, [onAppTab, counts.activity, markAppOpened])

  const asideRef = useRef<HTMLElement>(null)
  const [draggingProject, setDraggingProject] = useState<{ id: string; groupId: string } | null>(
    null,
  )
  const [manageOpen, setManageOpen] = useState(false)
  const [openGroupIds, setOpenGroupIds] = useState<Set<string>>(() => readOpenGroupIds())

  const persistOpenGroupIds = (next: Set<string>): void => {
    setOpenGroupIds(next)
    writeOpenGroupIds(next)
  }
  const toggleGroupOpen = (id: string): void => {
    persistOpenGroupIds(
      ((current: Set<string>) => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })(openGroupIds),
    )
  }
  const setGroupOpen = (id: string, open: boolean): void => {
    if (open === openGroupIds.has(id)) return
    persistOpenGroupIds(
      ((current: Set<string>) => {
        const next = new Set(current)
        if (open) next.add(id)
        else next.delete(id)
        return next
      })(openGroupIds),
    )
  }

  // Inactive projects are hidden from the sidebar entirely. They remain
  // editable from the "Manage Projects" modal and can be reactivated there.
  const activeProjects = useMemo(() => projects.filter((p) => p.active !== false), [projects])
  // Seed every project's activity state so each row shows live spinners + paused
  // icons, not just the active project (which self-seeds).
  useSeedActivities(useMemo(() => activeProjects.map((p) => p.id), [activeProjects]))

  const { mainGroups, allGroups, ungroupedProjects } = useMemo(
    () => splitGroupsAndProjects(groups, activeProjects),
    [groups, activeProjects],
  )

  // Preserve the user's current tab across project/group switches —
  // matches desktop's `handleProjectSwitch` / `handleGroupSelect`. If the
  // current scope is the same target type, carry the tab verbatim;
  // otherwise map across scopes via `projectTabToGroupTab` /
  // `groupTabToProjectTab` so equivalent surfaces (chat, tools, landing)
  // stay selected.
  const targetProjectTab: ShellTabKey = activeGroupId
    ? groupTabToProjectTab(activeGroupTab)
    : (activeTab ?? 'stories')
  const targetGroupTab: GroupTabKey = activeGroupId
    ? (activeGroupTab ?? 'home')
    : projectTabToGroupTab(activeTab)

  const selectProject = (id: string): void => {
    // App and Design only exist for some projects — carrying one to a project
    // without it would land on an empty view, so fall back to home.
    const targetMeta = projects.find((p) => p.id === id)?.metadata as ShellTabProjectFlags
    const tab = shellTabForProject(targetProjectTab, targetMeta)
    // Switching projects while inside Settings should keep the user on
    // their current sub-tab (`?tab=llms`, `?tab=github`, …). Settings is
    // mostly global; only `NotificationSettings` reads per-project state
    // and that re-renders automatically when `useActiveProject()` flips.
    // For other tabs, dropping the search params is the right call (a
    // selected story / file from the previous project doesn't carry over).
    const search = tab === 'settings' ? location.search : ''
    navigate(`/projects/${id}/${tab}${search}`)
  }
  const onSelectProject = (id: string): void =>
    id === activeProjectId ? selectProject(id) : requestLeave(() => selectProject(id))
  const onSelectGroup = (id: string): void => {
    navigate(`/groups/${id}/${targetGroupTab}`)
  }
  const onSelectAssistant = (): void => {
    navigate(assistantPath())
  }
  const onSelectTab = (next: ShellTabKey): void => {
    if (!projectId) return
    navigate(`/projects/${projectId}/${next}`)
  }
  const onSelectGroupTab = (next: GroupTabKey): void => {
    if (!activeGroupId) return
    navigate(`/groups/${activeGroupId}/${next}`)
  }
  const toggleCollapsed = (): void => {
    setUserPreferences({ sidebarCollapsed: !userCollapsed })
  }

  /**
   * Roving focus across all rows in the sidebar, regardless of section.
   * `[data-sidebar-row]` is set on each focusable row.
   */
  const onAsideKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    if (!asideRef.current) return
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    const rows = Array.from(asideRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_ROW_SELECTOR))
    if (rows.length === 0) return
    const active = document.activeElement as HTMLElement | null
    const currentIdx = active ? rows.indexOf(active) : -1
    let nextIdx = currentIdx
    if (e.key === 'ArrowDown')
      nextIdx = currentIdx < 0 ? 0 : Math.min(rows.length - 1, currentIdx + 1)
    else if (e.key === 'ArrowUp') nextIdx = currentIdx <= 0 ? 0 : currentIdx - 1
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = rows.length - 1
    if (nextIdx !== currentIdx) {
      e.preventDefault()
      rows[nextIdx].focus()
    }
  }

  const onProjectDragStart = (id: string, groupId: string) => (e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData(DND_PROJECT_MIME, id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggingProject({ id, groupId })
  }

  const onProjectDragOver = (e: DragEvent<HTMLElement>): void => {
    if (!e.dataTransfer.types.includes(DND_PROJECT_MIME) && draggingProject === null) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const onProjectDrop =
    (group: ProjectsGroup, targetIdx: number) => (e: DragEvent<HTMLElement>) => {
      e.preventDefault()
      const droppedId = e.dataTransfer.getData(DND_PROJECT_MIME) || draggingProject?.id
      setDraggingProject(null)
      if (!droppedId) return
      // Only reorder within the same group; cross-group moves aren't supported
      // by `reorderProject` (would need an explicit move endpoint).
      if (draggingProject && draggingProject.groupId !== group.id) return
      const fromIdx = group.projects.indexOf(droppedId)
      if (fromIdx < 0 || fromIdx === targetIdx) return
      void reorderProject(group.id, fromIdx, targetIdx)
    }

  const activeProject = activeProjects.find((p) => p.id === activeProjectId)
  const activeProjectGroup = activeProject
    ? mainGroups.find((g) => g.projects.includes(activeProject.id))
    : undefined

  return (
    <aside
      ref={asideRef}
      onKeyDown={onAsideKeyDown}
      className="flex flex-col h-full overflow-hidden border-r shrink-0 transition-[width]"
      style={{
        width: collapsed ? COLLAPSED_PX : EXPANDED_PX,
        borderColor: 'var(--border-subtle)',
        background: 'var(--surface-base)',
      }}
    >
      <header
        className={`flex items-center gap-2 p-3 shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={() => projectId && navigate(`/projects/${projectId}/stories`)}
            className="flex items-center gap-3 text-sm font-semibold"
            tabIndex={-1}
          >
            <img src="/icon.png" alt="Overseer" className="h-5 w-5 shrink-0" />
            <span>Overseer</span>
          </button>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1 rounded text-(--text-muted) hover:text-(--text-primary) hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            tabIndex={-1}
          >
            <IconMenu className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="shrink-0">
        <div className="mt-2 flex flex-col">
          <NavRow
            label={ASSISTANT_NAV_DEF.label}
            icon={navIcon(ASSISTANT_NAV_DEF.icon)}
            isActive={assistantActive}
            onClick={onSelectAssistant}
            collapsed={collapsed}
            indicator={assistantIndicator}
            badgeColors={badgeColors}
            look={badgeLook}
          />
        </div>
        {projectId && (
          <Section collapsed={collapsed} divider>
            {SHELL_TAB_DEFS.filter((t) => {
              if (t.key === 'settings') return false
              if ('hiddenInSidebar' in t && t.hiddenInSidebar) return false
              if (
                !projectShowsShellTab(
                  t.key,
                  projects.find((p) => p.id === projectId)?.metadata as ShellTabProjectFlags,
                )
              )
                return false
              return true
            }).map((tab) => {
              const isActive = tab.key === activeTab && !activeGroupId
              return (
                <NavRow
                  key={tab.key}
                  label={tab.label}
                  icon={navIcon(tab.icon)}
                  isActive={isActive}
                  onClick={() => onSelectTab(tab.key)}
                  collapsed={collapsed}
                  indicator={shellTabIndicator(tab.key, counts, {
                    viewing: isActive,
                    deploymentsWaiting,
                  })}
                  badgeColors={badgeColors}
                  look={badgeLook}
                />
              )
            })}
          </Section>
        )}

        {activeGroupId && (
          <Section collapsed={collapsed} divider>
            {GROUP_TAB_DEFS.filter(
              (tab) =>
                !tab.hiddenInSidebar &&
                groupShowsTab(
                  tab.key,
                  groups.find((g) => g.id === activeGroupId),
                ),
            ).map((tab) => (
              <NavRow
                key={tab.key}
                label={tab.label}
                icon={navIcon(tab.icon)}
                isActive={tab.key === activeGroupTab}
                onClick={() => onSelectGroupTab(tab.key)}
                collapsed={collapsed}
                indicator={groupTabIndicator(
                  tab.key,
                  getGroupChatBadge(activeGroupId),
                  getGroupBadgeState(activeGroupId, []).signIn.expired,
                  getGroupBadgeState(activeGroupId, []).process.waiting,
                  undefined,
                  deploymentsWaiting,
                )}
                badgeColors={badgeColors}
                look={badgeLook}
              />
            ))}
          </Section>
        )}
      </div>

      {/* Fixed "Projects" header — a divider between the menu items (above)
          and the scrolling project list (below). Only the list scrolls. */}
      <div className="shrink-0 mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        {!collapsed && (
          <div className="flex items-center justify-between gap-2 px-3 py-1">
            <span className="text-[10px] uppercase tracking-wider opacity-60">Projects</span>
            <div className="inline-flex items-center gap-1.5">
              <span className="text-xs text-(--text-secondary)">{activeProjects.length}</span>
              <Button size="sm" variant="secondary" onClick={() => setManageOpen(true)}>
                Manage
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        <div className="flex flex-col gap-0.5 pb-3">
          {activeProjects.length === 0 ? (
            !collapsed && <p className="text-sm opacity-60 px-3 py-1">No projects yet.</p>
          ) : collapsed ? (
            // Collapsed: show ONLY the active selection (project or group).
            // Everything else is hidden so the rail stays scannable.
            (() => {
              if (activeGroupId) {
                const g = groups.find((gg) => gg.id === activeGroupId)
                if (g)
                  return (
                    <GroupRow
                      group={g}
                      isActive
                      collapsed
                      onClick={() => undefined}
                      indicator={scopeBadgeIndicator(groupRollup(g, false))}
                      badgeColors={badgeColors}
                      look={badgeLook}
                    />
                  )
              }
              if (activeProject) {
                return (
                  <NavRow
                    label={activeProject.title}
                    icon={renderProjectIcon(asIconKey(activeProject.metadata?.icon))}
                    isActive
                    onClick={() => onSelectProject(activeProject.id)}
                    collapsed
                    dataLocation={activeProject.dataLocation}
                    indicator={scopeBadgeIndicator(getProjectBadgeState(activeProject.id))}
                    badgeColors={badgeColors}
                    look={badgeLook}
                  />
                )
              }
              return null
            })()
          ) : (
            <>
              {ungroupedProjects.map((p) => {
                const isActive = p.id === activeProjectId && !activeGroupId
                return (
                  <NavRow
                    key={p.id}
                    label={p.overrides?.title ?? p.title}
                    icon={renderProjectIcon(asIconKey(p.metadata?.icon))}
                    isActive={isActive}
                    onClick={() => onSelectProject(p.id)}
                    onIntent={() => void prefetchProjectStories(p.id)}
                    collapsed={collapsed}
                    dataLocation={p.dataLocation}
                    indicator={scopeBadgeIndicator(getProjectBadgeState(p.id))}
                    badgeColors={badgeColors}
                    look={badgeLook}
                  />
                )
              })}
              {allGroups.map((g) => {
                // A SCOPE group, and an OPEN folder, show just the group's OWN
                // state; a CLOSED folder rolls its member projects up too.
                const groupIsActive = g.id === activeGroupId
                const groupIndicator = scopeBadgeIndicator(groupRollup(g, openGroupIds.has(g.id)))
                return g.type === 'SCOPE' ? (
                  <GroupRow
                    key={g.id}
                    group={g}
                    isActive={groupIsActive}
                    collapsed={collapsed}
                    onClick={() => onSelectGroup(g.id)}
                    indicator={groupIndicator}
                    badgeColors={badgeColors}
                    look={badgeLook}
                  />
                ) : (
                  <GroupBlock
                    key={g.id}
                    group={g}
                    projects={activeProjects}
                    activeProjectId={activeProjectId}
                    activeGroupId={activeGroupId}
                    collapsed={collapsed}
                    isOpen={openGroupIds.has(g.id)}
                    onToggleOpen={() => toggleGroupOpen(g.id)}
                    autoOpenForActiveProject={
                      !!activeProject &&
                      g.projects.includes(activeProject.id) &&
                      !activeGroupId &&
                      activeProjectGroup?.id === g.id
                    }
                    onAutoOpen={() => setGroupOpen(g.id, true)}
                    onSelectProject={onSelectProject}
                    onSelectGroup={() => onSelectGroup(g.id)}
                    draggingId={draggingProject?.id ?? null}
                    onDragStart={onProjectDragStart}
                    onDragOver={onProjectDragOver}
                    onDrop={onProjectDrop}
                    getProjectBadgeState={getProjectBadgeState}
                    badgeColors={badgeColors}
                    look={badgeLook}
                    headerIndicator={groupIndicator}
                  />
                )
              })}
            </>
          )}
        </div>
      </div>

      {(() => {
        const settingsTab = SHELL_TAB_DEFS.find((t) => t.key === 'settings')
        if (!settingsTab) return null
        const global = assistantActive || globalSettingsActive || (!projectId && !activeGroupId)
        return (
          <div className="shrink-0 border-t py-1" style={{ borderColor: 'var(--border-subtle)' }}>
            <NavRow
              label={settingsTab.label}
              icon={navIcon(settingsTab.icon)}
              isActive={
                global
                  ? globalSettingsActive
                  : activeGroupId
                    ? activeGroupTab === 'settings'
                    : activeTab === 'settings'
              }
              onClick={() => {
                if (globalSettingsActive) {
                  if (settingsSearch && location.search !== settingsSearch) {
                    navigate(`/settings${settingsSearch}`, { replace: true })
                  }
                  return
                }
                const path = global
                  ? '/settings'
                  : activeGroupId
                    ? `/groups/${activeGroupId}/settings`
                    : `/projects/${projectId}/settings`
                navigate(`${path}${settingsSearch}`)
              }}
              collapsed={collapsed}
              indicator={settingsIndicator}
              badgeColors={badgeColors}
              look={badgeLook}
            />
          </div>
        )
      })()}
      {manageOpen && <ProjectManagerModal onRequestClose={() => setManageOpen(false)} />}
    </aside>
  )
}

function asIconKey(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined
}

const OPEN_GROUPS_LS_KEY = 'thefactory-overseer-web:sidebar.openGroupIds'

/** Read the persisted set of expanded sidebar group ids. Survives navigation
 *  AND reloads — moving between projects or visiting a group page shouldn't
 *  reset which folders the user had open. */
function readOpenGroupIds(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(OPEN_GROUPS_LS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'))
    }
  } catch {
    // unparseable / unavailable localStorage — fall through to empty set
  }
  return new Set()
}

function writeOpenGroupIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OPEN_GROUPS_LS_KEY, JSON.stringify(Array.from(ids)))
  } catch {
    // ignore storage errors
  }
}

function Section({
  label,
  collapsed,
  children,
  headerActions,
  divider = false,
}: {
  label?: string
  collapsed: boolean
  children: ReactNode
  headerActions?: ReactNode
  /** Draw a horizontal divider above this section. Stays visible in collapsed mode. */
  divider?: boolean
}): React.JSX.Element {
  return (
    <div
      className={`flex flex-col mb-3 ${divider ? 'mt-2 pt-2 border-t' : 'mt-2'}`}
      style={divider ? { borderColor: 'var(--border-subtle)' } : undefined}
    >
      {!collapsed && label && (
        <div className="flex items-center justify-between gap-2 px-3 py-1">
          <span className="text-[10px] uppercase tracking-wider opacity-60">{label}</span>
          {headerActions}
        </div>
      )}
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  )
}

/**
 * A MAIN group with an expand/collapse folder icon and its member projects
 * nested beneath. Auto-opens when the active project lives in this group.
 */
function GroupBlock({
  group,
  projects,
  activeProjectId,
  activeGroupId,
  collapsed,
  isOpen,
  onToggleOpen,
  autoOpenForActiveProject,
  onAutoOpen,
  onSelectProject,
  onSelectGroup,
  draggingId,
  onDragStart,
  onDragOver,
  onDrop,
  getProjectBadgeState,
  badgeColors,
  look,
  headerIndicator,
}: {
  group: ProjectsGroup
  projects: ReturnType<typeof useProjects>['projects']
  activeProjectId: string | undefined
  activeGroupId: string | undefined
  collapsed: boolean
  isOpen: boolean
  onToggleOpen: () => void
  /** True when the active project lives in this group and the group should
   *  auto-expand on mount/navigation if it isn't already open. */
  autoOpenForActiveProject: boolean
  onAutoOpen: () => void
  onSelectProject: (id: string) => void
  onSelectGroup: () => void
  draggingId: string | null
  onDragStart: (id: string, groupId: string) => (e: DragEvent<HTMLElement>) => void
  onDragOver: (e: DragEvent<HTMLElement>) => void
  onDrop: (group: ProjectsGroup, targetIdx: number) => (e: DragEvent<HTMLElement>) => void
  /** Per-project badge resolver from the parent's `useBadgeCounts`. */
  getProjectBadgeState: (projectId: string) => ScopeBadgeState
  badgeColors: BadgeColors
  look: InkBadgeLook
  /** The header row's indicator. The parent resolves it from the group's OWN
   *  state when the folder is open (members show their own rows) and from the
   *  rollup (group + members) when collapsed. */
  headerIndicator: NavRowIndicator
}): React.JSX.Element {
  // Auto-expand when the active project lives in this group. We don't ever
  // auto-collapse — once the user toggles a group closed, navigating away
  // and back should leave it closed.
  useEffect(() => {
    if (autoOpenForActiveProject && !isOpen) onAutoOpen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenForActiveProject])

  const memberProjects = group.projects
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is (typeof projects)[number] => Boolean(p))

  const isActive = group.id === activeGroupId

  return (
    <div className="flex flex-col gap-0.5 mb-1">
      <div
        data-sidebar-row
        className="flex items-center gap-0 text-sm w-full"
        style={{
          background: isActive ? 'var(--color-brand-50)' : 'transparent',
          color: isActive ? 'var(--color-brand-700)' : 'inherit',
        }}
      >
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-controls={`group-${group.id}`}
          className="inline-flex h-9 w-10 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
        >
          {isOpen ? <IconFolderOpen className="w-4 h-4" /> : <IconFolder className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onSelectGroup}
          title={navRowTitle(group.title, headerIndicator)}
          className="flex-1 text-left text-sm py-2 pr-1 font-medium truncate"
        >
          {group.title}
        </button>
        {headerIndicator.kind !== 'none' && (
          <span className="inline-flex items-center justify-center shrink-0 pr-1">
            <NavIndicator indicator={headerIndicator} badgeColors={badgeColors} look={look} />
          </span>
        )}
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-controls={`group-${group.id}`}
          aria-label={isOpen ? `Collapse ${group.title}` : `Expand ${group.title}`}
          className="inline-flex h-9 w-8 items-center justify-center text-(--text-muted) hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
        >
          {isOpen ? (
            <IconChevronDown className="w-4 h-4" />
          ) : (
            <IconChevronRight className="w-4 h-4" />
          )}
        </button>
      </div>
      {isOpen && (
        <div id={`group-${group.id}`} className="flex flex-col gap-0.5">
          {memberProjects.map((p, idx) => {
            const projectIsActive = p.id === activeProjectId && !activeGroupId
            return (
              <NavRow
                key={p.id}
                label={p.overrides?.title ?? p.title}
                icon={renderProjectIcon(asIconKey(p.metadata?.icon))}
                isActive={projectIsActive}
                onClick={() => onSelectProject(p.id)}
                onIntent={() => void prefetchProjectStories(p.id)}
                collapsed={collapsed}
                indent
                draggable
                isDragging={draggingId === p.id}
                onDragStart={onDragStart(p.id, group.id)}
                onDragOver={onDragOver}
                onDrop={onDrop(group, idx)}
                dataLocation={p.dataLocation}
                indicator={scopeBadgeIndicator(getProjectBadgeState(p.id))}
                badgeColors={badgeColors}
                look={look}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

/** A flat group row used for SCOPE groups + collapsed-active rendering. */
function GroupRow({
  group,
  isActive,
  collapsed,
  onClick,
  indicator,
  badgeColors,
  look,
}: {
  group: ProjectsGroup
  isActive: boolean
  collapsed: boolean
  onClick: () => void
  indicator: NavRowIndicator
  badgeColors: BadgeColors
  look: InkBadgeLook
}): React.JSX.Element {
  const icon =
    group.type === 'SCOPE' ? (
      <IconCollection className="w-4.5 h-4.5" />
    ) : (
      <IconFolder className="w-4.5 h-4.5" />
    )
  return (
    <NavRow
      label={group.title}
      icon={icon}
      isActive={isActive}
      onClick={onClick}
      collapsed={collapsed}
      indicator={indicator}
      badgeColors={badgeColors}
      look={look}
    />
  )
}

function NavRow({
  label,
  icon,
  isActive,
  onClick,
  onIntent,
  collapsed,
  indicator,
  badgeColors,
  look,
  indent = false,
  draggable = false,
  isDragging = false,
  onDragStart,
  onDragOver,
  onDrop,
  dataLocation,
}: {
  label: string
  icon: ReactNode
  isActive: boolean
  onClick: () => void
  /** The row is about to be opened — a pointer rests on it, or it has focus. */
  onIntent?: () => void
  collapsed: boolean
  /** Trailing ink badge / paused icon / news dot, resolved by the headless `navRowIndicator` family. */
  indicator?: NavRowIndicator
  badgeColors?: BadgeColors
  look?: InkBadgeLook
  indent?: boolean
  draggable?: boolean
  isDragging?: boolean
  onDragStart?: (e: DragEvent<HTMLElement>) => void
  onDragOver?: (e: DragEvent<HTMLElement>) => void
  onDrop?: (e: DragEvent<HTMLElement>) => void
  /** Project's data-location, when this row represents a project. */
  dataLocation?: 'central' | 'inProject'
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onIntent}
      onFocus={onIntent}
      data-sidebar-row
      aria-current={isActive ? 'true' : undefined}
      title={navRowTitle(label, indicator ?? { kind: 'none' })}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`relative flex items-center gap-2 py-2 text-left text-sm w-full focus:outline-none focus-visible:ring-2 ${
        collapsed ? 'justify-center px-0' : 'px-3'
      }`}
      style={{
        background: isActive ? 'var(--color-brand-50)' : 'transparent',
        color: isActive ? 'var(--color-brand-700)' : 'inherit',
        opacity: isDragging ? 0.4 : 1,
        paddingLeft: !collapsed && indent ? '1.75rem' : undefined,
      }}
    >
      <span
        aria-hidden
        className="inline-flex h-5 w-5 items-center justify-center shrink-0 [&>svg]:w-4.5 [&>svg]:h-4.5"
      >
        {icon}
      </span>
      {!collapsed && <span className="truncate flex-1">{label}</span>}
      {!collapsed && dataLocation === 'inProject' && (
        <span
          aria-label="Stored in this project’s repository"
          title="This project’s stories and chats are kept in its own git repository, not in the thefactory-overseer project."
          className="text-[10px] opacity-70 shrink-0"
        >
          ◉
        </span>
      )}
      {indicator && badgeColors && look && (
        <NavIndicator
          indicator={indicator}
          badgeColors={badgeColors}
          look={look}
          collapsed={collapsed}
        />
      )}
    </button>
  )
}
