import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  APP_POINTING_TEXT,
  agentAppNotesOf,
  appDeepLinkFromParams,
  appPointingSource,
  agentPageCaption,
  agentPageOf,
  bridgeMessageName,
  driverOf,
  navCurrentReply,
  shownSession,
  useAgentDriving,
  useAppPointing,
  useChats,
  useProjectAppView,
  useProjectDataBridge,
  useProjects,
  useProjectsGroups,
  useRemoteBrowser,
  type AgentTurn,
  type AppDeepLink,
  type AppNote,
  type AppPagePointing,
  type AppPointing,
  type AppPointingProject,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import {
  AgentPageBand,
  AppPointingBar,
  Button,
  PageBesideChat,
  ProjectAppView,
  RemoteBrowserView,
  remoteBrowserCaptureAdapter,
  type ChatMessageLike,
} from 'thefactory-ui/web'
import { getChatContextKey } from '@core/chats/chatKey'
import { projectHasApp, pointingProjects, websitePointingSource } from '@core/chats/chatPointing'
import { IDLE_REMOTE_BROWSER_API } from '@core/chats/chatPointingConstants'
import type { PointingPage } from '@core/chats/chatPointingTypes'
import { createAppSnapshotAdapter } from '@services/appSnapshotAdapter'
import { useReportPagePointing } from '../shell/pagePointing'

/** What the composer gets from pointing: the + menu's entries, the bar and the note rows' links. */
export type ChatPointingComposer = {
  onPointAtApp?: (projectId?: string) => void
  appName?: string
  onOpenWebsite?: (projectId?: string) => void
  pointingProjects?: readonly AppPointingProject[]
  pointing?: AppPointing
  agentBand?: ReactNode
  onShowNote?: (id: string) => void
  linkedNoteId?: string | null
  onLinkNote?: (id: string | null) => void
}

export type ChatPointingProps = {
  context: ChatContext
  /** Offer the + menu's Point at the app and Open a website: a chat a person writes in, open. */
  enabled: boolean
  /** Where the chat's agent turn stands: whether the agent drives its page now is read off it. */
  agentTurn: AgentTurn
  /** The composer's notes. */
  notes: AppNote[]
  onChangeNotes: (notes: AppNote[]) => void
  /** The chat's messages: the agent's notes on its replies show on the page. */
  messages: readonly ChatMessageLike[]
  /** The chat, given what its composer shows. */
  children: (composer: ChatPointingComposer) => ReactNode
  /** The App tab beside the chat: it guards leaving its own app, and suspends it while the chat's is open. */
  appHost?: {
    requestOpen: (open: () => void) => void
    setOpen: (open: boolean) => void
  }
}

type OpenPage = PointingPage & { chatKey: string }

function ChatAppPage({
  projectId,
  pointing,
  onRoute,
}: {
  projectId: string
  pointing: AppPagePointing
  onRoute: (route: AppDeepLink | null) => void
}): React.JSX.Element {
  const { url, key, error, refresh } = useProjectAppView(projectId)
  const bridge = useProjectDataBridge(projectId)
  const [params] = useSearchParams()
  const [initialRoute] = useState(() => appDeepLinkFromParams(Object.fromEntries(params)) ?? null)
  const route = useRef(initialRoute)
  useEffect(() => onRoute(initialRoute), [initialRoute, onRoute])
  return (
    <ProjectAppView
      url={url}
      remountKey={key}
      deepLink={initialRoute}
      pointing={pointing}
      onNavChanged={(next) => {
        route.current = next
        onRoute(next)
      }}
      onBridgeMessage={(request) =>
        bridgeMessageName(request.type) === 'nav.current'
          ? navCurrentReply(route.current, window.location.href)
          : bridge(request)
      }
      style={{ width: '100%', height: '100%' }}
      fallback={
        error ? (
          <div role="alert" className="p-3">
            App view unavailable.{' '}
            <Button size="sm" onClick={() => void refresh()}>
              Retry
            </Button>
          </div>
        ) : (
          <p role="status" className="p-3">
            Loading app…
          </p>
        )
      }
    />
  )
}

/**
 * A chat pointing at a page beside it: the composer's + menu opens the chat's project app, or a
 * website, beside the chat; the pointing bar drives it and each pick or mark becomes a note row in
 * the composer. A group or Overseer chat's + menu asks which project's app or pages first. The
 * agent's notes show on the page. While the agent drives a page not shown (its turn runs and its latest step is a pointing call), a band of the composer says
 * so and what it is doing, with Watch; once it is done driving for now with the page still open, the band
 * quietly says so, with Watch and Close. Watching it, the bar itself is the agent's: what it is
 * doing, and a neutral Hide for Close. Capture takes the app's picture
 * through the shell's app snapshot, and a website's from the frame it shows.
 */
export default function ChatPointing({
  context,
  enabled,
  agentTurn,
  notes,
  onChangeNotes,
  messages,
  children,
  appHost,
}: ChatPointingProps): React.JSX.Element {
  const chatKey = getChatContextKey(context)
  const [phone, setPhone] = useState(false)
  const { projects } = useProjects()
  const { getGroupById } = useProjectsGroups()
  const [openPage, setOpenPage] = useState<OpenPage | null>(null)
  const [chatShown, setChatShown] = useState(false)
  const [appRoute, setAppRoute] = useState<AppDeepLink | null>(null)
  const open = openPage?.chatKey === chatKey ? openPage : null
  const latestNotes = useRef(notes)
  latestNotes.current = notes
  const appPage = useRef<HTMLDivElement>(null)
  const { uploadAttachment } = useChats()

  const choices = enabled
    ? pointingProjects(
        context,
        projects.map((project) => ({
          id: project.id,
          title: project.overrides?.title ?? project.title,
          hasApp: projectHasApp(project.metadata),
        })),
        context.groupId ? (getGroupById(context.groupId)?.projects ?? []) : [],
      )
    : []
  const appChoices = choices.filter((project) => project.hasApp)
  const browserProjectId = open?.projectId ?? context.projectId
  const projectTitle = (id: string): string =>
    choices.find((project) => project.id === id)?.title ?? id

  const { state, store, agentActivity } = useRemoteBrowser({
    projectId: browserProjectId ?? '',
    context,
    visible: open?.kind === 'website',
    onAddNotes: (added) => {
      const kept = latestNotes.current
      const ids = new Set(kept.map((note) => note.id))
      onChangeNotes([...kept, ...added.filter((note) => !ids.has(note.id))])
    },
    ...(browserProjectId ? {} : { api: IDLE_REMOTE_BROWSER_API }),
  })
  const shown = shownSession(state)
  const agentDriving = useAgentDriving(agentTurn, messages, agentActivity)
  const frame = useRef(state.frame)
  frame.current = state.frame
  const snapshot = window.appSnapshot
  const appCapture = useMemo(
    () => (snapshot ? createAppSnapshotAdapter(snapshot, () => appPage.current) : null),
    [snapshot],
  )
  const websiteCapture = useMemo(() => remoteBrowserCaptureAdapter(() => frame.current), [])

  const showNow = (page: PointingPage): void => {
    setOpenPage({ ...page, chatKey })
    setAppRoute(null)
    setChatShown(false)
  }
  const show = (page: PointingPage): void => {
    if (page.kind === 'app' && appHost) appHost.requestOpen(() => showNow(page))
    else showNow(page)
  }
  const close = (): void => {
    setOpenPage(null)
    setChatShown(false)
  }
  const start = (kind: PointingPage['kind'], chosen?: string): void => {
    const projectId = chosen ?? context.projectId
    if (!projectId) return
    if (open?.kind === kind && open.projectId === projectId) {
      setChatShown(false)
      return
    }
    show({ kind, projectId })
  }

  const pointing = useAppPointing({
    projectId: open?.projectId ?? context.projectId ?? '',
    context,
    source:
      open?.kind === 'website'
        ? websitePointingSource(shown?.url, shown?.title)
        : appPointingSource(appRoute),
    name:
      open?.kind === 'website'
        ? APP_POINTING_TEXT.websiteName
        : APP_POINTING_TEXT.appOf(projectTitle(open?.projectId ?? '')),
    notes,
    onChangeNotes,
    agentNotes: agentAppNotesOf(messages),
    deepLink: appRoute,
    onClose: close,
    capture: {
      adapter: open?.kind === 'website' ? websiteCapture : appCapture,
      upload: uploadAttachment,
    },
    onShowPage: (page) => {
      if (open?.kind !== 'website')
        show({ kind: 'website', projectId: browserProjectId ?? page.projectId })
      return browserProjectId ? store.showPage(page) : undefined
    },
  })
  useReportPagePointing(!!open)
  const appOpen = open?.kind === 'app'
  const setHostOpen = appHost?.setOpen
  useLayoutEffect(() => {
    if (!appOpen || !setHostOpen) return
    setHostOpen(true)
    return () => setHostOpen(false)
  }, [appOpen, setHostOpen])

  const agentSession = agentPageOf(state)
  const agentPage =
    enabled && browserProjectId && agentSession
      ? { projectId: browserProjectId, session: agentSession }
      : null
  const watching = open?.kind === 'website' && shown?.sessionId === agentSession?.sessionId
  const agentBand =
    agentPage && !watching ? (
      <AgentPageBand
        working={agentDriving}
        page={agentPage.session}
        activity={agentActivity ?? null}
        onWatch={() => {
          show({ kind: 'website', projectId: agentPage.projectId })
          store.show(agentPage.session.sessionId)
        }}
        onClose={() => void store.closeAgentPage()}
      />
    ) : null
  const bar =
    open?.kind === 'website' && driverOf(state) === 'agent'
      ? {
          ...pointing.bar,
          agentDrives: true,
          agentWorking: agentDriving,
          agentCaption: agentSession ? agentPageCaption(agentSession, agentActivity) : null,
        }
      : pointing.bar

  const composer: ChatPointingComposer = {
    ...(appChoices.length
      ? {
          onPointAtApp: (projectId?: string) => start('app', projectId),
          ...(context.projectId && appChoices[0]
            ? { appName: APP_POINTING_TEXT.appOf(appChoices[0].title) }
            : {}),
        }
      : {}),
    ...(choices.length
      ? { onOpenWebsite: (projectId?: string) => start('website', projectId) }
      : {}),
    ...(context.projectId ? {} : { pointingProjects: choices }),
    ...(open && !phone ? { pointing: bar } : {}),
    ...(agentBand ? { agentBand } : {}),
    onShowNote: (id) => {
      const note = notes.find((item) => item.id === id)
      if (!open && note) {
        show({
          kind: note.source?.kind === 'website' ? 'website' : 'app',
          projectId: note.projectId,
        })
      }
      setChatShown(false)
      pointing.showNote(id)
    },
    linkedNoteId: pointing.linkedNoteId,
    onLinkNote: pointing.onLinkNote,
  }

  const page = open ? (
    open.kind === 'app' ? (
      <div ref={appPage} data-project-id={open.projectId} className="flex min-h-0 flex-1 flex-col">
        <ChatAppPage
          key={open.projectId}
          projectId={open.projectId}
          pointing={pointing.page}
          onRoute={setAppRoute}
        />
      </div>
    ) : (
      <RemoteBrowserView
        state={state}
        store={store}
        compact={phone}
        pointing={pointing.page}
        agentDriving={agentDriving}
      />
    )
  ) : undefined

  return (
    <PageBesideChat
      {...(page ? { page } : {})}
      chatShown={chatShown}
      onNarrowChange={setPhone}
      {...(pointing.page.capture ? { capture: pointing.page.capture } : {})}
      bar={
        <>
          {agentBand}
          <AppPointingBar
            pointing={bar}
            compact
            noteCount={notes.length}
            onShowChat={() => setChatShown(true)}
          />
        </>
      }
      chat={children(composer)}
    />
  )
}
