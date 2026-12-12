import { lazy, Suspense, useCallback, useEffect, useMemo } from 'react'
import ProjectReferenceRendering from './ui/components/ProjectReferenceRendering'
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import type { ReactNode } from 'react'
import { CodeBlockThemeProvider } from 'thefactory-ui/headless'
import { AgentsProvider } from 'thefactory-ui/headless'
import { ApiProvider } from '@core/contexts/ApiContext'
import {
  AppSettingsProviderConnected,
  ChatDropController,
  localStorageAdapter,
  subscribePageHidden,
} from 'thefactory-ui/web'
import { useAppSettings } from 'thefactory-ui/headless'
import { AuthProvider, useAuth } from '@core/contexts/AuthContext'
import { ChatsProvider } from 'thefactory-ui/headless'
import { CostsProvider } from 'thefactory-ui/headless'
import { EntitiesProvider } from 'thefactory-ui/headless'
import { FilesProvider } from 'thefactory-ui/headless'
import { GitProvider } from 'thefactory-ui/headless'
import { GitCredentialsProvider } from 'thefactory-ui/headless'
import { IngestionProvider } from 'thefactory-ui/headless'
import { DataSourcesProvider } from 'thefactory-ui/headless'
import { LLMConfigsProviderConnected } from 'thefactory-ui/web'
import { CliConfigsProvider } from 'thefactory-ui/headless'
import { NativeDictationTriggerContext, OverseerProvider } from 'thefactory-ui/headless'
import { macOsDictationTrigger } from './core/speech/macOsDictationTrigger'
import { ProjectsProvider, useProjects, useRenamedProjectRoute } from 'thefactory-ui/headless'
import { ProjectsGroupsProvider, useProjectsGroups } from 'thefactory-ui/headless'
import { TemplatesProvider } from 'thefactory-ui/headless'
import { StoriesProvider } from 'thefactory-ui/headless'
import { TestsProvider } from 'thefactory-ui/headless'
import { ToolsProvider } from 'thefactory-ui/headless'
import { WebSearchKeysProvider } from 'thefactory-ui/headless'
import { ProviderConnectionsProvider } from 'thefactory-ui/headless'
import { PdfPagesProvider, ShortcutsProviderConnected } from 'thefactory-ui/web'
import { PDF_PAGES_LOADER } from '@services/pdfPagesConstants'
import { SignInSessionHost } from 'thefactory-ui/web'
import { systemBrowserSignInOpener } from '@core/signIn/systemBrowserSignInOpener'
import { ShortcutsHelp } from 'thefactory-ui/web'
import { DiagnosticsOverlay } from 'thefactory-ui/web'
import DisconnectedBanner from '@ui/components/shell/DisconnectedBanner'
import EventNotifier from '@ui/components/shell/EventNotifier'
import DeepLinkOpener from '@ui/components/shell/DeepLinkOpener'
import { ScreenErrorBoundary } from 'thefactory-ui/web'
import Sidebar from '@ui/components/shell/Sidebar'
import ReportIssueFrameConnected, {
  ReportIssueCommandMenu,
} from '@ui/components/shell/ReportIssueFrameConnected'
import { PagePointingProvider } from '@ui/components/shell/PagePointingContext'
import {
  ASSISTANT_NAV_DEF,
  EVIDENCE_REFERENCE_COPY,
  isGroupTabKey,
  isShellTabKey,
  SHELL_TAB_DEFS,
  type GroupTabKey,
  type ShellTabKey,
} from 'thefactory-ui/headless'
import { useApplyTheme } from '@ui/hooks/useApplyTheme'
import GlobalSettingsShell from '@ui/components/shell/GlobalSettingsShell'
import AssistantView from '@ui/screens/AssistantView'
import ChatView from '@ui/screens/ChatView'
import FilesView from '@ui/screens/FilesView'
import DesignView from '@ui/screens/DesignView'
import GroupChatView from '@ui/screens/GroupChatView'
import GroupNotesView from '@ui/screens/GroupNotesView'
import GroupSearchView from '@ui/screens/GroupSearchView'
import GroupStoriesView from '@ui/screens/GroupStoriesView'
import GroupStoryView from '@ui/screens/GroupStoryView'
import GroupHomeView from '@ui/screens/GroupHomeView'
import GitView from '@ui/screens/GitView'
import LiveDataView from '@ui/screens/LiveDataView'
import NotesView from '@ui/screens/NotesView'
import KnowledgeView from '@ui/screens/KnowledgeView'
import SearchView from '@ui/screens/SearchView'
import ProcessesTab from '@ui/screens/ProcessesTab'
import EvidenceScreen from '@ui/screens/EvidenceScreen'
import GroupProcessesView from '@ui/screens/GroupProcessesView'
import GroupProcessRunView from '@ui/screens/GroupProcessRunView'
import {
  BackendStartupGate,
  LoadingScreen,
  ProjectTimelineView,
  WelcomeView,
} from 'thefactory-ui/web'
import LoginScreen from '@ui/screens/LoginScreen'
import SettingsView from '@ui/screens/SettingsView'
import StoriesView from '@ui/screens/StoriesView'
import ProjectAppTab from '@ui/screens/ProjectAppTab'
import TestsView from '@ui/screens/TestsView'
import OwnerToolsTabView from '@ui/screens/OwnerToolsTabView'
import ToolsStoryView from '@ui/screens/ToolsStoryView'

const SIGN_IN_OPENER = systemBrowserSignInOpener(window)
const GroupTicketsView = lazy(() => import('@ui/screens/GroupTicketsView'))
const DeploymentView = lazy(() => import('@ui/screens/DeploymentView'))
const GroupDeploymentView = lazy(() => import('@ui/screens/GroupDeploymentView'))
const GroupTicketView = lazy(() => import('@ui/screens/GroupTicketView'))

/**
 * Desktop's `App.tsx`. Mirrors [web's same-named file](../../../../thefactory-overseer-web/src/App.tsx)
 * structurally — same provider order, same Routes shape, same `MainShell` /
 * `GroupShell` / `AuthedRoot` decomposition. Differences:
 *
 * - No `BrowserRouter` here (it's a `HashRouter` mounted in `main.tsx` because
 *   the renderer loads from `file://` in production).
 * - `BackendGate` is a layout route hosting all data providers; `LoginScreen`
 *   lives outside it. Web doesn't need this — its `baseUrl` is a build-time
 *   constant and its `token` loads synchronously from `localStorage`, so its
 *   data providers can mount immediately. Desktop's auth state is async
 *   (safeStorage IPC), so the gate enforces the invariant that no data
 *   provider mounts (and so no HTTP call fires) before the SDK is configured.
 */
function BackendGate(): React.JSX.Element {
  const { ready, baseUrl, token } = useAuth()
  const navigate = useNavigate()
  const openCredentialSettings = useCallback(
    (projectId: string) => navigate(`/projects/${projectId}/settings?tab=github`),
    [navigate],
  )
  if (!ready) return <LoadingScreen label="Initializing…" />
  if (!baseUrl || !token) return <Navigate to="/login" replace />
  return (
    <BackendStartupGate>
      <LLMConfigsProviderConnected>
        <CliConfigsProvider>
          <GitCredentialsProvider>
            <WebSearchKeysProvider>
              <ProviderConnectionsProvider>
                <OverseerProvider>
                  <ProjectsProvider>
                    <ProjectsGroupsProvider>
                      <TemplatesProvider>
                        <StoriesProvider>
                          <FilesProvider>
                            <ProjectReferenceRendering>
                              <GitProvider
                                storage={localStorageAdapter}
                                onOpenCredentialSettings={openCredentialSettings}
                              >
                                <CostsProvider>
                                  <ChatsProvider
                                    draftStorage={localStorageAdapter}
                                    subscribeAppHidden={subscribePageHidden}
                                  >
                                    <AgentsProvider>
                                      <TestsProvider>
                                        <ToolsProvider>
                                          <EntitiesProvider>
                                            <DataSourcesProvider>
                                              <IngestionProvider>
                                                <EventNotifier />
                                                <DeepLinkOpener />
                                                <DiagnosticsOverlay />
                                                <ShortcutsHelp />
                                                <SignInSessionHost opener={SIGN_IN_OPENER} />
                                                <ChatDropController />
                                                <ReportIssueFrameConnected>
                                                  <ReportIssueCommandMenu />
                                                  <PagePointingProvider>
                                                    <PdfPagesProvider load={PDF_PAGES_LOADER}>
                                                      <div className="flex h-full w-full flex-col">
                                                        <DisconnectedBanner />
                                                        <div className="min-h-0 flex-1">
                                                          <Outlet />
                                                        </div>
                                                      </div>
                                                    </PdfPagesProvider>
                                                  </PagePointingProvider>
                                                </ReportIssueFrameConnected>
                                              </IngestionProvider>
                                            </DataSourcesProvider>
                                          </EntitiesProvider>
                                        </ToolsProvider>
                                      </TestsProvider>
                                    </AgentsProvider>
                                  </ChatsProvider>
                                </CostsProvider>
                              </GitProvider>
                            </ProjectReferenceRendering>
                          </FilesProvider>
                        </StoriesProvider>
                      </TemplatesProvider>
                    </ProjectsGroupsProvider>
                  </ProjectsProvider>
                </OverseerProvider>
              </ProviderConnectionsProvider>
            </WebSearchKeysProvider>
          </GitCredentialsProvider>
        </CliConfigsProvider>
      </LLMConfigsProviderConnected>
    </BackendStartupGate>
  )
}

function MainShell(): React.JSX.Element {
  const { pathname, search, hash } = useLocation()
  const route = useRenamedProjectRoute(`${pathname}${search}${hash}`)
  if (route.kind === 'redirect') return <Navigate to={route.to} replace />
  if (route.kind === 'wait') return <LoadingScreen label="Loading your projects…" />
  return <ProjectShell />
}

function ProjectShell(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    projectId,
    tab: tabParam,
    storyId,
    contextKey,
    processRunId,
    evidenceId,
    toolsStoryId,
  } = useParams<{
    projectId: string
    tab: string
    storyId: string
    contextKey: string
    processRunId: string
    evidenceId: string
    toolsStoryId: string
  }>()
  const { projects, activeProjectId, setActiveProjectId } = useProjects()

  const isFilesPath =
    !!projectId &&
    (() => {
      const base = `/projects/${projectId}/files`
      return location.pathname === base || location.pathname.startsWith(`${base}/`)
    })()
  const tab: ShellTabKey = storyId
    ? 'stories'
    : toolsStoryId
      ? 'tools'
      : processRunId
        ? 'processes'
        : contextKey
          ? 'chat'
          : isFilesPath
            ? 'files'
            : isShellTabKey(tabParam)
              ? tabParam
              : 'stories'
  const view: ShellTabKey | 'evidence' = evidenceId ? 'evidence' : tab

  useEffect(() => {
    if (!projectId || projectId === activeProjectId) return
    if (projects.some((p) => p.id === projectId)) setActiveProjectId(projectId)
  }, [projectId, projects, activeProjectId, setActiveProjectId])

  useEffect(() => {
    if (
      !projectId ||
      storyId ||
      toolsStoryId ||
      contextKey ||
      isFilesPath ||
      processRunId ||
      evidenceId
    )
      return
    if (!isShellTabKey(tabParam)) navigate(`/projects/${projectId}/stories`, { replace: true })
  }, [
    projectId,
    tabParam,
    storyId,
    toolsStoryId,
    contextKey,
    isFilesPath,
    processRunId,
    evidenceId,
    navigate,
  ])
  const projectOwner = useMemo(() => (projectId ? { projectId } : undefined), [projectId])

  const screenLabel =
    view === 'evidence'
      ? EVIDENCE_REFERENCE_COPY.evidence
      : (SHELL_TAB_DEFS.find((t) => t.key === view)?.label ?? view)

  return (
    <div className="flex flex-row w-full h-full overflow-hidden">
      <Sidebar projectId={projectId} {...(view === 'evidence' ? {} : { activeTab: view })} />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <div className="flex-1 min-h-0">
          <ScreenErrorBoundary key={view} screen={screenLabel}>
            {view === 'evidence' && <EvidenceScreen />}
            {view === 'stories' && <StoriesView />}
            {view === 'deployment' && (
              <Suspense fallback={null}>
                <DeploymentView />
              </Suspense>
            )}
            {view === 'app' && <ProjectAppTab />}
            {view === 'chat' && <ChatView />}
            {view === 'search' && <SearchView />}
            {view === 'files' && <FilesView />}
            {view === 'design' && <DesignView />}
            {view === 'notes' && <NotesView />}
            {view === 'knowledge' && <KnowledgeView />}
            {view === 'git' && <GitView />}
            {view === 'tests' && <TestsView />}
            {view === 'tools' &&
              projectOwner &&
              (toolsStoryId ? (
                <ToolsStoryView owner={projectOwner} storyId={toolsStoryId} />
              ) : (
                <OwnerToolsTabView owner={projectOwner} />
              ))}
            {view === 'live-data' && <LiveDataView />}
            {view === 'processes' && (
              <ProcessesTab
                projectId={projectId}
                {...(processRunId ? { selectedRunId: processRunId } : {})}
              />
            )}
            {view === 'timeline' && <ProjectTimelineView />}
            {view === 'settings' && projectId && (
              <SettingsView scope={{ kind: 'project', projectId }} />
            )}
          </ScreenErrorBoundary>
        </div>
      </div>
    </div>
  )
}

function GroupShell(): React.JSX.Element {
  const {
    groupId,
    tab: tabParam,
    contextKey,
    groupRunId,
    processRunId,
    groupStoryId,
    ticketKey,
    toolsStoryId,
  } = useParams<{
    groupId: string
    tab: string
    contextKey: string
    groupRunId: string
    processRunId: string
    groupStoryId: string
    ticketKey: string
    toolsStoryId: string
  }>()
  const { setActiveGroupId } = useProjectsGroups()
  const navigate = useNavigate()

  useEffect(() => {
    if (groupId) setActiveGroupId(groupId)
  }, [groupId, setActiveGroupId])

  const tab: GroupTabKey = contextKey
    ? 'chat'
    : ticketKey
      ? 'tickets'
      : toolsStoryId
        ? 'tools'
        : groupRunId || processRunId
          ? 'processes'
          : groupStoryId
            ? 'stories'
            : isGroupTabKey(tabParam)
              ? tabParam
              : 'home'

  useEffect(() => {
    if (
      !groupId ||
      contextKey ||
      groupRunId ||
      processRunId ||
      groupStoryId ||
      ticketKey ||
      toolsStoryId
    )
      return
    if (!isGroupTabKey(tabParam)) navigate(`/groups/${groupId}/home`, { replace: true })
  }, [
    groupId,
    tabParam,
    contextKey,
    groupRunId,
    processRunId,
    groupStoryId,
    ticketKey,
    toolsStoryId,
    navigate,
  ])
  const groupOwner = useMemo(() => (groupId ? { groupId } : undefined), [groupId])

  return (
    <div className="flex flex-row w-full h-full overflow-hidden">
      <Sidebar activeGroupTab={tab} activeGroupId={groupId} />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <div className="flex-1 min-h-0">
          <ScreenErrorBoundary key={tab} screen={`Group · ${tab}`}>
            {tab === 'home' && <GroupHomeView />}
            {tab === 'chat' && <GroupChatView />}
            {tab === 'stories' && (groupStoryId ? <GroupStoryView /> : <GroupStoriesView />)}
            {tab === 'tickets' && (
              <Suspense fallback={null}>
                {ticketKey ? <GroupTicketView /> : <GroupTicketsView />}
              </Suspense>
            )}
            {tab === 'search' && <GroupSearchView />}
            {tab === 'notes' && <GroupNotesView />}
            {tab === 'deployment' && (
              <Suspense fallback={null}>
                <GroupDeploymentView />
              </Suspense>
            )}
            {tab === 'tools' &&
              groupOwner &&
              (toolsStoryId ? (
                <ToolsStoryView owner={groupOwner} storyId={toolsStoryId} />
              ) : (
                <OwnerToolsTabView owner={groupOwner} />
              ))}
            {tab === 'processes' &&
              (processRunId ? <GroupProcessRunView /> : <GroupProcessesView />)}
            {tab === 'settings' && groupId && <SettingsView scope={{ kind: 'group', groupId }} />}
          </ScreenErrorBoundary>
        </div>
      </div>
    </div>
  )
}

/**
 * The Assistant page, under the same rail as a project or group. Its
 * conversations belong to no project; the rail keeps the active project's tabs
 * below the Assistant item.
 */
function AssistantShell(): React.JSX.Element {
  const { activeProjectId } = useProjects()
  return (
    <div className="flex flex-row w-full h-full overflow-hidden">
      <Sidebar projectId={activeProjectId ?? undefined} assistantActive />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <div className="flex-1 min-h-0">
          <ScreenErrorBoundary screen={ASSISTANT_NAV_DEF.label}>
            <AssistantView />
          </ScreenErrorBoundary>
        </div>
      </div>
    </div>
  )
}

function AuthedRoot(): React.JSX.Element {
  const { isLoaded, loadError, projects, activeProjectId } = useProjects()

  if (!isLoaded) return <LoadingScreen label="Loading your projects…" />
  if (loadError)
    return <LoadingScreen label="Could not reach the backend" error={loadError.message} />
  if (projects.length === 0) return <WelcomeView />

  const target = activeProjectId ?? projects[0].id
  return <Navigate to={`/projects/${target}/stories`} replace />
}

function ThemeApplier(): null {
  useApplyTheme()
  return null
}

function CodeBlockThemeBridge({ children }: { children: ReactNode }): React.JSX.Element {
  const { settings } = useAppSettings()
  return (
    <CodeBlockThemeProvider value={settings.userPreferences.codeBlockTheme}>
      {children}
    </CodeBlockThemeProvider>
  )
}

export default function App(): React.JSX.Element {
  return (
    <NativeDictationTriggerContext.Provider value={macOsDictationTrigger}>
      <AppSettingsProviderConnected>
        <ThemeApplier />
        <CodeBlockThemeBridge>
          <ShortcutsProviderConnected>
            <AuthProvider>
              <ApiProvider>
                <div className="flex flex-col h-full w-full overflow-hidden">
                  <div className="flex flex-1 min-h-0 overflow-hidden">
                    <Routes>
                      <Route path="/login" element={<LoginScreen />} />
                      <Route element={<BackendGate />}>
                        <Route path="/" element={<AuthedRoot />} />
                        <Route path="/assistant/:contextKey" element={<AssistantShell />} />
                        <Route path="/assistant" element={<AssistantShell />} />
                        <Route path="/settings" element={<GlobalSettingsShell />} />
                        <Route path="/groups/:groupId/chat/:contextKey" element={<GroupShell />} />
                        <Route
                          path="/groups/:groupId/stories/:groupStoryId"
                          element={<GroupShell />}
                        />
                        <Route
                          path="/groups/:groupId/processes/:groupRunId"
                          element={<GroupShell />}
                        />
                        <Route
                          path="/groups/:groupId/process-runs/:processRunId"
                          element={<GroupShell />}
                        />
                        <Route
                          path="/groups/:groupId/tickets/:ticketKey/process-runs/:processRunId"
                          element={<GroupShell />}
                        />
                        <Route
                          path="/groups/:groupId/tickets/:ticketKey"
                          element={<GroupShell />}
                        />
                        <Route
                          path="/groups/:groupId/tools/stories/:toolsStoryId"
                          element={<GroupShell />}
                        />
                        <Route path="/groups/:groupId/:tab" element={<GroupShell />} />
                        <Route path="/groups/:groupId" element={<GroupShell />} />
                        <Route
                          path="/projects/:projectId/tools/stories/:toolsStoryId"
                          element={<MainShell />}
                        />
                        <Route
                          path="/projects/:projectId/stories/:storyId"
                          element={<MainShell />}
                        />
                        <Route
                          path="/projects/:projectId/process-runs/:processRunId"
                          element={<MainShell />}
                        />
                        <Route
                          path="/projects/:projectId/evidence/:evidenceId"
                          element={<MainShell />}
                        />
                        <Route
                          path="/projects/:projectId/chat/:contextKey"
                          element={<MainShell />}
                        />
                        <Route path="/projects/:projectId/files/*" element={<MainShell />} />
                        <Route path="/projects/:projectId/:tab" element={<MainShell />} />
                        <Route path="/projects/:projectId" element={<MainShell />} />
                      </Route>
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </div>
                </div>
              </ApiProvider>
            </AuthProvider>
          </ShortcutsProviderConnected>
        </CodeBlockThemeBridge>
      </AppSettingsProviderConnected>
    </NativeDictationTriggerContext.Provider>
  )
}
