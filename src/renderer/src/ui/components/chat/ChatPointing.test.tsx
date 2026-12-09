import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useEffect, useRef } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  REMOTE_BROWSER_EMPTY_STATE,
  useAppPointing,
  useRemoteBrowser,
  type AgentTurn,
  type AppNote,
  type AppPagePointing,
  type RemoteBrowserAgentActivity,
  type RemoteBrowserState,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { AppPointingBar, type ChatMessageLike } from 'thefactory-ui/web'
import { IDLE_REMOTE_BROWSER_API } from '@core/chats/chatPointingConstants'
import { PagePointingProvider } from '../shell/PagePointingContext'
import { usePagePointing } from '../shell/pagePointing'
import ChatPointing, { type ChatPointingComposer } from './ChatPointing'

const { pages, upload } = vi.hoisted(() => ({
  pages: [] as { kind: string; pointing: AppPagePointing; projectId?: string }[],
  upload: vi.fn(async () => '.factory/attachments/chat/app-snapshot.png'),
}))
vi.mock('thefactory-ui/headless', async (importOriginal) => {
  const actual = await importOriginal<typeof import('thefactory-ui/headless')>()
  return {
    ...actual,
    useProjects: () => ({
      projects: [
        { id: 'acme', title: 'Acme', metadata: { hasApp: true } },
        {
          id: 'tools',
          title: 'Tools',
          overrides: { title: 'The Tools' },
          metadata: { appDir: 'app' },
        },
        { id: 'docs', title: 'Docs' },
      ],
    }),
    useProjectsGroups: () => ({
      getGroupById: (id: string) =>
        id === 'g' ? { projects: ['acme', 'tools', 'docs'] } : undefined,
    }),
    useRemoteBrowser: vi.fn(),
    useAgentDriving: (
      turn: AgentTurn,
      messages: readonly ChatMessageLike[],
      activity?: RemoteBrowserAgentActivity | null,
    ) => (actual as typeof import('thefactory-ui/headless')).agentDriving(turn, messages, activity),
    useAppPointing: vi.fn((actual as typeof import('thefactory-ui/headless')).useAppPointing),
    useProjectAppView: () => ({ url: 'http://app.test/', key: 0, error: null, refresh: vi.fn() }),
    useProjectDataBridge: () => vi.fn(),
    useChats: () => ({ uploadAttachment: upload }),
  }
})
vi.mock('thefactory-ui/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('thefactory-ui/web')>()),
  ProjectAppView: ({ pointing }: { pointing: AppPagePointing }) => {
    pages.push({ kind: 'app', pointing })
    return <section aria-label="App page" />
  },
  RemoteBrowserView: ({
    pointing,
    agentDriving,
  }: {
    pointing: AppPagePointing
    agentDriving?: boolean
  }) => {
    pages.push({ kind: 'website', pointing })
    return <section aria-label="Website page" data-driving={agentDriving ? 'yes' : 'no'} />
  },
}))

const PROJECT: ChatContext = { type: 'PROJECT_TOPIC', projectId: 'acme', topicId: 't' }
const GROUP: ChatContext = { type: 'GROUP', groupId: 'g' }
const OVERSEER: ChatContext = { type: 'GENERAL', timestamp: '1' }

const AGENT_PAGE = {
  sessionId: 'a',
  url: 'https://acme.dev/pricing',
  title: 'Pricing',
  holder: { kind: 'agent' as const, runId: 'r' },
  createdAt: 1,
}
const call = (name: string): ChatMessageLike => ({
  role: 'tool',
  content: '',
  toolCall: { toolCallId: name, name },
  toolResult: { type: 'success' },
})
const ASKED: ChatMessageLike = { role: 'user', content: 'Check the pricing page' }
const POINTING = call('appNotePick')
const PICKING: RemoteBrowserAgentActivity = {
  sessionId: 'a',
  action: 'picking',
  phase: 'start',
  label: '“Start trial” link',
}

const chatMounts = vi.fn()
let latest: ChatPointingComposer = {}

function Chat({ composer }: { composer: ChatPointingComposer }): React.JSX.Element {
  latest = composer
  const once = useRef(false)
  useEffect(() => {
    if (!once.current) chatMounts()
    once.current = true
  }, [])
  return (
    <div>
      <h2>Chat header</h2>
      {composer.onPointAtApp ? (
        <button onClick={() => composer.onPointAtApp?.()}>Point at {composer.appName}</button>
      ) : null}
      {composer.onOpenWebsite ? (
        <button onClick={() => composer.onOpenWebsite?.()}>Open a website</button>
      ) : null}
      <section aria-label="Composer">{composer.agentBand ?? null}</section>
      {composer.pointing ? <AppPointingBar pointing={composer.pointing} /> : null}
    </div>
  )
}

function PointingFlag(): React.JSX.Element {
  return <p>{usePagePointing() ? 'Shell folded' : 'Shell open'}</p>
}

const storeShow = vi.fn()
const closeAgentPage = vi.fn(async () => undefined)

function setBrowser(
  state: Partial<RemoteBrowserState> = {},
  activity?: RemoteBrowserAgentActivity,
): void {
  vi.mocked(useRemoteBrowser).mockReturnValue({
    state: { ...REMOTE_BROWSER_EMPTY_STATE, ...state },
    store: { show: storeShow, closeAgentPage } as unknown as ReturnType<
      typeof useRemoteBrowser
    >['store'],
    ...(activity ? { agentActivity: activity } : {}),
  })
}

function mount({
  context = PROJECT,
  enabled = true,
  notes = [],
  messages = [ASKED, POINTING],
  onChangeNotes = vi.fn(),
  appHost,
  agentTurn = { running: true },
}: {
  context?: ChatContext
  enabled?: boolean
  agentTurn?: AgentTurn
  notes?: AppNote[]
  messages?: ChatMessageLike[]
  onChangeNotes?: (notes: AppNote[]) => void
  appHost?: { requestOpen: (open: () => void) => void; setOpen: (open: boolean) => void }
} = {}): ReturnType<typeof render> & { switchTo: (ctx: ChatContext) => void } {
  const ui = (ctx: ChatContext): React.JSX.Element => (
    <MemoryRouter>
      <PagePointingProvider>
        <PointingFlag />
        <ChatPointing
          context={ctx}
          enabled={enabled}
          agentTurn={agentTurn}
          notes={notes}
          onChangeNotes={onChangeNotes}
          messages={messages}
          {...(appHost ? { appHost } : {})}
        >
          {(composer) => <Chat composer={composer} />}
        </ChatPointing>
      </PagePointingProvider>
    </MemoryRouter>
  )
  const view = render(ui(context))
  return { ...view, switchTo: (ctx: ChatContext) => view.rerender(ui(ctx)) }
}

beforeEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      disconnect = vi.fn()
    },
  )
  pages.length = 0
  chatMounts.mockClear()
  setBrowser()
})

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  vi.mocked(useRemoteBrowser).mockReset()
})

describe('ChatPointing', () => {
  it('offers the project’s app and a website in a project chat', () => {
    mount()
    expect(screen.getByRole('button', { name: 'Point at Acme app' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Open a website' })).toBeVisible()
    expect(useRemoteBrowser).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'acme', context: PROJECT, visible: false }),
    )
  })

  it('offers nothing where the chat cannot point, and lists no browser routes for it', () => {
    mount({ enabled: false, context: GROUP })
    expect(screen.queryByRole('button', { name: /Point at/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open a website' })).not.toBeInTheDocument()
    expect(useRemoteBrowser).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: '', api: IDLE_REMOTE_BROWSER_API }),
    )
  })

  it('opens the app beside the chat with the bar above the composer, folding the shell', () => {
    mount()
    expect(screen.getByText('Shell open')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    expect(screen.getByRole('region', { name: 'App page' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Pointing at Acme app' })).toBeInTheDocument()
    expect(screen.getByText('Shell folded')).toBeInTheDocument()
    expect(pages.at(-1)?.pointing.mode).toBe('pick')
    fireEvent.click(screen.getByRole('button', { name: 'Stop pointing and close the page' }))
    expect(screen.queryByRole('region', { name: 'App page' })).not.toBeInTheDocument()
    expect(screen.getByText('Shell open')).toBeInTheDocument()
    expect(chatMounts).toHaveBeenCalledTimes(1)
  })

  it('makes a pick on the app a note of the chat’s project, on the app’s page', () => {
    const onChangeNotes = vi.fn()
    mount({ onChangeNotes })
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    act(() =>
      pages
        .at(-1)
        ?.pointing.onAddNote?.({ kind: 'element', selector: '#buy', outerHtml: '<b/>' }, 'Bigger'),
    )
    expect(onChangeNotes).toHaveBeenCalledWith([
      expect.objectContaining({
        projectId: 'acme',
        comment: 'Bigger',
        source: { kind: 'app' },
        targets: [expect.objectContaining({ selector: '#buy' })],
      }),
    ])
  })

  it('opens a website through the chat’s project, its picks added to the notes once', () => {
    const kept: AppNote = { id: 'n1', projectId: 'acme', comment: '', targets: [] }
    const onChangeNotes = vi.fn()
    mount({ notes: [kept], onChangeNotes })
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Pointing at Website' })).toBeInTheDocument()
    expect(useRemoteBrowser).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: 'acme', visible: true }),
    )
    const added: AppNote = { id: 'n2', projectId: 'acme', comment: 'x', targets: [] }
    act(() => vi.mocked(useRemoteBrowser).mock.lastCall?.[0].onAddNotes?.([kept, added]))
    expect(onChangeNotes).toHaveBeenCalledWith([kept, added])
  })

  it('names the website at the address it shows', () => {
    setBrowser({
      sessions: [
        {
          sessionId: 's',
          url: 'https://acme.dev/',
          title: 'Acme',
          holder: { kind: 'person' },
          createdAt: 1,
        },
      ],
      shownId: 's',
    })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByText('https://acme.dev/')).toBeInTheDocument()
  })

  it('offers a group chat its projects to choose from, then opens the chosen project’s app', () => {
    mount({ context: GROUP })
    expect(latest.pointingProjects).toEqual([
      { id: 'acme', title: 'Acme', hasApp: true },
      { id: 'tools', title: 'The Tools', hasApp: true },
      { id: 'docs', title: 'Docs', hasApp: false },
    ])
    expect(latest.appName).toBeUndefined()
    act(() => latest.onPointAtApp?.('tools'))
    expect(screen.getByRole('region', { name: 'Pointing at The Tools app' })).toBeInTheDocument()
    expect(useRemoteBrowser).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: 'tools' }),
    )
  })

  it('offers only a website in a chat whose project has no app', () => {
    mount({ context: { type: 'PROJECT', projectId: 'docs' } })
    expect(screen.queryByRole('button', { name: /^Point at/ })).not.toBeInTheDocument()
    expect(latest.pointingProjects).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
  })

  it('opens a website through the project an Overseer chat chose, and nothing without one', () => {
    mount({ context: OVERSEER })
    expect(latest.pointingProjects?.map((project) => project.id)).toEqual(['acme', 'tools', 'docs'])
    act(() => latest.onOpenWebsite?.('acme'))
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stop pointing and close the page' }))
    act(() => latest.onPointAtApp?.())
    expect(screen.queryByRole('region', { name: 'App page' })).not.toBeInTheDocument()
  })

  it('switches the page to another project the chat chose', () => {
    mount({ context: GROUP })
    act(() => latest.onPointAtApp?.('acme'))
    act(() => latest.onPointAtApp?.('tools'))
    expect(screen.getByRole('region', { name: 'Pointing at The Tools app' })).toBeInTheDocument()
  })

  it('shows the agent’s page as a band of the composer, what it is doing, and Watch opens it', () => {
    setBrowser({ sessions: [AGENT_PAGE] }, PICKING)
    mount()
    const band = within(screen.getByRole('region', { name: 'Composer' })).getByRole('region', {
      name: 'Agent is using a page',
    })
    expect(band).toHaveTextContent('acme.dev/pricing')
    expect(band).toHaveTextContent('Picking “Start trial” link')
    fireEvent.click(
      within(band).getByRole('button', { name: 'Watch the agent’s page beside the chat' }),
    )
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
    expect(storeShow).toHaveBeenCalledWith('a')
  })

  it('keeps the agent’s band above the bar while pointing at the app, Close still red', () => {
    setBrowser({ sessions: [AGENT_PAGE] })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    expect(screen.getByRole('region', { name: 'Agent is using a page' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop pointing and close the page' })).toBeVisible()
  })

  it('makes the bar the agent’s while it drives the page shown: one bar, no band, Hide not Close', () => {
    setBrowser({ sessions: [AGENT_PAGE], shownId: 'a' }, PICKING)
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.queryByRole('region', { name: 'Agent is using a page' })).not.toBeInTheDocument()
    const bar = screen.getByRole('region', { name: 'Agent is using this page' })
    expect(bar).toHaveTextContent('Picking “Start trial” link')
    expect(bar).toHaveTextContent('The agent keeps working')
    expect(
      screen.queryByRole('button', { name: 'Stop pointing and close the page' }),
    ).not.toBeInTheDocument()
    fireEvent.click(
      within(bar).getByRole('button', { name: 'Hide the page; the agent keeps working' }),
    )
    expect(screen.queryByRole('region', { name: 'Website page' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Agent is using a page' })).toBeInTheDocument()
  })

  it('keeps the red Close once the person takes over the agent’s page', () => {
    setBrowser({ sessions: [AGENT_PAGE], shownId: 'a', takenOver: true })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByRole('button', { name: 'Stop pointing and close the page' })).toBeVisible()
  })

  it('quiets the band once the agent’s turn ended with its page open, and Close closes the page', () => {
    setBrowser({ sessions: [AGENT_PAGE] })
    mount({ agentTurn: { running: false } })
    expect(screen.queryByRole('region', { name: 'Agent is using a page' })).not.toBeInTheDocument()
    const band = screen.getByRole('region', { name: 'The agent’s page is open' })
    expect(band).toHaveTextContent('acme.dev/pricing')
    fireEvent.click(within(band).getByRole('button', { name: 'Close the agent’s page' }))
    expect(closeAgentPage).toHaveBeenCalledOnce()
  })

  it('is done driving once the turn ends, even mid-step on the page', () => {
    setBrowser({ sessions: [AGENT_PAGE] }, PICKING)
    mount({ agentTurn: { running: false } })
    expect(screen.queryByRole('region', { name: 'Agent is using a page' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'The agent’s page is open' })).toBeInTheDocument()
  })

  it('drives while its turn runs and its latest step is a pointing call', () => {
    setBrowser({ sessions: [AGENT_PAGE] })
    mount({ messages: [ASKED, call('mcp__thefactory__appNoteScroll')] })
    expect(screen.getByRole('region', { name: 'Agent is using a page' })).toBeInTheDocument()
  })

  it('is done driving once it calls another tool, writes to the person, or asks them', () => {
    setBrowser({ sessions: [AGENT_PAGE] })
    const view = mount({ messages: [ASKED, POINTING, call('readPaths')] })
    expect(screen.getByRole('region', { name: 'The agent’s page is open' })).toBeInTheDocument()
    view.unmount()
    const replied = mount({
      messages: [ASKED, POINTING, { role: 'assistant', content: 'The button is hidden.' }],
    })
    expect(screen.getByRole('region', { name: 'The agent’s page is open' })).toBeInTheDocument()
    replied.unmount()
    mount({ agentTurn: { running: true, waitingOnPerson: true } })
    expect(screen.getByRole('region', { name: 'The agent’s page is open' })).toBeInTheDocument()
  })

  it('tells the page view whether the agent drives it, for its Agent driving badge', () => {
    setBrowser({ sessions: [AGENT_PAGE], shownId: 'a' })
    const view = mount()
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByRole('region', { name: 'Website page' })).toHaveAttribute(
      'data-driving',
      'yes',
    )
    view.unmount()
    mount({ messages: [ASKED, POINTING, call('readPaths')] })
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(screen.getByRole('region', { name: 'Website page' })).toHaveAttribute(
      'data-driving',
      'no',
    )
  })

  it('names the bar The agent’s page once the agent is done with the page shown', () => {
    setBrowser({ sessions: [AGENT_PAGE], shownId: 'a' })
    mount({ agentTurn: { running: false } })
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    const bar = screen.getByRole('region', { name: 'The agent’s page' })
    expect(bar).not.toHaveTextContent('The agent keeps working')
    expect(within(bar).getByRole('button', { name: 'Hide the agent’s page' })).toBeVisible()
  })

  it('shows no agent band where the chat cannot point', () => {
    setBrowser({ sessions: [AGENT_PAGE] })
    mount({ enabled: false })
    expect(screen.queryByRole('region', { name: 'Agent is using a page' })).not.toBeInTheDocument()
  })

  it('draws the agent’s notes on the page beside the person’s', () => {
    const agent: AppNote = {
      id: 'a1',
      projectId: 'acme',
      comment: 'Here',
      author: 'agent',
      targets: [{ kind: 'element', selector: 'h1', outerHtml: '<h1/>' }],
    }
    mount({ messages: [{ role: 'assistant', content: 'Look', appNotes: [agent] }] })
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    expect(pages.at(-1)?.pointing.notes).toEqual([agent])
  })

  it('opens a closed note’s page to show it, and flashes the note', () => {
    const note: AppNote = {
      id: 'w1',
      projectId: 'acme',
      comment: '',
      source: { kind: 'website', url: 'https://x.dev' },
      targets: [],
    }
    mount({ notes: [note] })
    act(() => latest.onShowNote?.('w1'))
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
    expect(pages.at(-1)?.pointing.flashNoteId).toBe('w1')
  })

  it('shows the website page a note the agent shows is on', async () => {
    const showPage = vi.fn().mockResolvedValue(undefined)
    vi.mocked(useRemoteBrowser).mockReturnValue({
      state: REMOTE_BROWSER_EMPTY_STATE,
      store: { showPage } as unknown as ReturnType<typeof useRemoteBrowser>['store'],
    })
    mount()
    const page = { projectId: 'acme', sessionId: 'agent-1' }
    await act(async () => {
      await vi.mocked(useAppPointing).mock.lastCall?.[0].onShowPage?.(page)
    })
    expect(screen.getByRole('region', { name: 'Website page' })).toBeInTheDocument()
    expect(showPage).toHaveBeenCalledWith(page)
  })

  it('opens the agent’s page through its project in a chat with none chosen', async () => {
    mount({ context: OVERSEER })
    await act(async () => {
      await vi.mocked(useAppPointing).mock.lastCall?.[0].onShowPage?.({
        projectId: 'tools',
        sessionId: 'agent-1',
      })
    })
    expect(useRemoteBrowser).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: 'tools' }),
    )
  })

  it('keeps the page closed for a note made on Overseer itself', () => {
    const note: AppNote = {
      id: 'o1',
      projectId: 'acme',
      comment: '',
      source: { kind: 'overseer', path: '/projects/acme/stories', title: 'Stories' },
      targets: [],
    }
    mount({ notes: [note] })
    act(() => latest.onShowNote?.('o1'))
    expect(screen.queryByRole('region', { name: /page/ })).not.toBeInTheDocument()
    expect(pages).toHaveLength(0)
  })

  it('keeps the page closed for a note it cannot find', () => {
    mount()
    act(() => latest.onShowNote?.('missing'))
    expect(screen.queryByRole('region', { name: /page/ })).not.toBeInTheDocument()
  })

  it('links a note row and its page mark', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    act(() => latest.onLinkNote?.('n1'))
    expect(latest.linkedNoteId).toBe('n1')
    expect(pages.at(-1)?.pointing.linkedNoteId).toBe('n1')
  })

  it('starts closed in another chat', () => {
    const view = mount()
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    view.switchTo({ type: 'PROJECT', projectId: 'acme' })
    expect(screen.queryByRole('region', { name: 'App page' })).not.toBeInTheDocument()
  })

  it('asks the App tab before opening the chat’s app, and keeps it told while open', () => {
    let pending: (() => void) | undefined
    const appHost = { requestOpen: vi.fn((open: () => void) => (pending = open)), setOpen: vi.fn() }
    mount({ appHost })
    fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
    expect(screen.queryByRole('region', { name: 'App page' })).not.toBeInTheDocument()
    act(() => pending?.())
    expect(screen.getByRole('region', { name: 'App page' })).toBeInTheDocument()
    expect(appHost.setOpen).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Stop pointing and close the page' }))
    expect(appHost.setOpen).toHaveBeenLastCalledWith(false)
  })

  it('opens a website without asking the App tab', () => {
    const appHost = { requestOpen: vi.fn(), setOpen: vi.fn() }
    mount({ appHost })
    fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
    expect(appHost.requestOpen).not.toHaveBeenCalled()
    expect(appHost.setOpen).not.toHaveBeenCalled()
  })

  describe('in a space too narrow for both', () => {
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        value: 500,
      })
    })

    it('covers the chat with the page and the bar under it, the chat one press away', () => {
      mount({ notes: [{ id: 'n', projectId: 'acme', comment: '', targets: [] }] })
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      expect(screen.getByRole('region', { name: 'App page' })).toBeInTheDocument()
      expect(latest.pointing).toBeUndefined()
      expect(screen.getByText('Shell folded')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Chat · 1 note' }))
      expect(screen.getByTestId('page-over-chat')).toHaveClass('invisible')
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      expect(screen.getByTestId('page-over-chat')).not.toHaveClass('invisible')
      expect(chatMounts).toHaveBeenCalledTimes(1)
    })

    it('shows the page again for a row’s Show on page', () => {
      const note: AppNote = { id: 'n', projectId: 'acme', comment: '', targets: [] }
      mount({ notes: [note] })
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      fireEvent.click(screen.getByRole('button', { name: 'Chat · 1 note' }))
      act(() => latest.onShowNote?.('n'))
      expect(screen.getByTestId('page-over-chat')).not.toHaveClass('invisible')
    })

    it('makes the bar under the agent’s page the agent’s, with no band, and Hide', () => {
      setBrowser({ sessions: [AGENT_PAGE], shownId: 'a' }, PICKING)
      mount()
      fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
      expect(latest.pointing).toBeUndefined()
      expect(latest.agentBand).toBeUndefined()
      expect(document.querySelector('[data-agent-page]')).toBeNull()
      const hide = screen.getByRole('button', { name: 'Hide the page; the agent keeps working' })
      expect(hide.closest('[data-app-pointing]')).toHaveTextContent('Agent is using this page')
      expect(hide.closest('[data-app-pointing]')).toHaveTextContent('Picking “Start trial” link')
      fireEvent.click(hide)
      expect(screen.queryByTestId('page-over-chat')).not.toBeInTheDocument()
      expect(document.querySelector('[data-agent-page]')).not.toBeNull()
    })

    it('closes the page from the bar', () => {
      mount()
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      fireEvent.click(screen.getByRole('button', { name: 'Stop pointing and close the page' }))
      expect(screen.queryByTestId('page-over-chat')).not.toBeInTheDocument()
    })
  })

  describe('Capture', () => {
    afterEach(() => {
      Reflect.deleteProperty(window, 'appSnapshot')
    })

    it('takes the app’s picture through the shell’s snapshot of the page beside the chat', async () => {
      const png = new Uint8Array([137, 80, 78, 71]) as Uint8Array<ArrayBuffer>
      const marks: (string | null)[] = []
      const capture = vi.fn(async () => {
        const page = document.querySelector('[data-snapshot-request]')
        marks.push(page?.getAttribute('data-project-id') ?? null)
        return { png, image: { width: 200, height: 160 }, appViewport: { width: 100, height: 80 } }
      })
      Object.assign(window, { appSnapshot: { capture, cancel: vi.fn(async () => {}) } })
      Object.assign(URL, { createObjectURL: () => 'blob:picture', revokeObjectURL: () => {} })
      const onChangeNotes = vi.fn()
      mount({ onChangeNotes })
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      await act(async () => {
        fireEvent.click(screen.getByRole('radio', { name: 'Capture' }))
      })
      expect(capture).toHaveBeenCalledOnce()
      expect(marks).toEqual(['acme'])
      expect(document.querySelector('[data-snapshot-request]')).toBeNull()
      await act(async () => {
        pages.at(-1)!.pointing.capture!.onAdd('Too tight')
      })
      const [notes] = onChangeNotes.mock.calls.at(-1)! as [AppNote[]]
      expect(notes.at(-1)).toMatchObject({
        projectId: 'acme',
        comment: 'Too tight',
        screenshotFile: '.factory/attachments/chat/app-snapshot.png',
      })
      expect(notes.at(-1)!.kind).toBe('capture')
    })

    it('offers no Capture of the app where the shell has no snapshot, and one of a website', () => {
      mount()
      fireEvent.click(screen.getByRole('button', { name: 'Point at Acme app' }))
      expect(screen.queryByRole('radio', { name: 'Capture' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Open a website' }))
      expect(screen.getByRole('radio', { name: 'Capture' })).toBeInTheDocument()
    })
  })
})
