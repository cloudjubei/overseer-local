import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEffect, useMemo, useState } from 'react'
import { getChatContextKey } from '@core/chats/chatKey'
import { useRequestBadgeCounts } from '@core/notifications/useRequestBadgeCounts'
import type { ChatContext } from 'thefactory-ui/headless/api'
import type { ChatBodyProps } from 'thefactory-ui/web'
import type { AppNote } from 'thefactory-ui/headless'
import type { ChatRecordingRef } from 'thefactory-tools/types'
import ChatBodyForContext from './ChatBodyForContext'
import type { ChatPointingComposer, ChatPointingProps } from './ChatPointing'

const work = vi.hoisted(() => ({
  processStatus: 'running',
  requestStatus: 'in_progress',
  startAgain: vi.fn<() => Promise<void>>(),
  retryable: true,
  chatContextId: undefined as string | undefined,
  readTurn:
    vi.fn<
      (input: { query: { chatContextId: string } }) => Promise<{ data: { active: boolean } }>
    >(),
  readCliRuns: vi.fn(),
  listRequests: vi.fn(),
  cancelProcess: vi.fn(),
  send: vi.fn(),
  abort: vi.fn(),
  appAuth: undefined as string | undefined,
  drafts: new Map<string, { appNotes?: AppNote[]; recordings?: ChatRecordingRef[] }>(),
  pointing: undefined as ChatPointingProps | undefined,
  messageRoute: 'send',
  sendResult: vi.fn(),
}))
const snapshotNote: AppNote = {
  id: 'snapshot-note',
  projectId: 'receiver',
  comment: 'Unsaved marker',
  targets: [
    {
      kind: 'area',
      rect: { x: 0, y: 0, width: 10, height: 10, space: 'app-viewport' },
    },
  ],
  screenshotFile: '.factory/attachments/app-snapshot.png',
}
const recording: ChatRecordingRef = {
  clip: '.chat-attachments/assistant/recording-1.webm',
  bundle: '.chat-attachments/assistant/recording-1.webm.recording',
  streams: ['video', 'console', 'network'],
  ticked: ['video'],
  source: { kind: 'overseer', path: '/projects/receiver/stories', title: 'Home' },
}
const context: ChatContext = {
  type: 'FEATURE_REQUEST',
  projectId: 'receiver',
  featureRequestId: 'request',
}
const contextKey = '/projects/receiver/feature-requests/request'
const lastMessage = 'Started work on the request.'
const linkedChatKey = '/projects/receiver/stories/linked-story'
const turnListeners = new Set<(event: { chatContextId: string; active: boolean }) => void>()
const reconnectListeners = new Set<() => void>()
const ws = {
  getState: () => 'open',
  on: (event: string, listener: (data: { chatContextId: string; active: boolean }) => void) => {
    if (event === 'completion:turn') turnListeners.add(listener)
    return () => turnListeners.delete(listener)
  },
  onReconnect: (listener: () => void) => {
    reconnectListeners.add(listener)
    return () => reconnectListeners.delete(listener)
  },
}

function emitTurn(chatContextId: string, active: boolean): void {
  for (const listener of turnListeners) listener({ chatContextId, active })
}

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@ui/hooks/useNavigateToResource', () => ({ useNavigateToResource: () => vi.fn() }))
vi.mock('@ui/hooks/useNavigateToGroupRun', () => ({ useNavigateToGroupRun: () => vi.fn() }))
vi.mock('@core/contexts/AuthContext', () => ({ useAuth: () => ({ token: work.appAuth }) }))
vi.mock('./ChatPointing', () => ({
  default: (props: ChatPointingProps) => {
    work.pointing = props
    const composer: ChatPointingComposer = props.enabled
      ? { onPointAtApp: vi.fn(), appName: 'Receiver app', onOpenWebsite: vi.fn() }
      : {}
    return props.children(composer)
  },
}))
vi.mock('@core/notifications/useBadgeCounts', () => ({ markChatSeen: vi.fn() }))
vi.mock('./ToolCall/renderers', () => ({ getToolHeaderPath: vi.fn(), renderToolCall: vi.fn() }))
vi.mock('./FeatureRequestFullModal', () => ({
  default: ({ requestId }: { requestId?: string }) =>
    requestId ? <div role="dialog">Full request {requestId}</div> : null,
}))
vi.mock('@ui/components/agents/RunModelChipConnected', () => ({ renderLaunchModelChip: vi.fn() }))
vi.mock('thefactory-ui/headless/api', () => ({
  abortChatCompletion: work.abort,
  getChatTurn: work.readTurn,
  listCliAgentRunSummaries: work.readCliRuns,
  listFeatureRequests: work.listRequests,
  useApi: () => ({ ws, wsState: 'open' }),
  extractErrorMessage: vi.fn(),
}))
vi.mock('thefactory-ui/headless', () => ({
  featureRequestChatContext: vi.fn(),
  composerMessageRoute: () => ({ kind: work.messageRoute }),
  useReviewChatSlot: () => ({}),
  composerRunIdOfChat: () => undefined,
  useAgents: () => ({}),
  useChatComposer: (owner: ChatContext) => ({
    attachments: [],
    send: work.send,
    queue: {},
    appNotes: work.drafts.get(getChatContextKey(owner))?.appNotes,
    setAppNotes: (appNotes: AppNote[]) => work.drafts.set(getChatContextKey(owner), { appNotes }),
    recordings: work.drafts.get(getChatContextKey(owner))?.recordings,
    setRecordings: (recordings: ChatRecordingRef[]) => {
      const key = getChatContextKey(owner)
      work.drafts.set(key, { ...work.drafts.get(key), recordings })
    },
  }),
  setDraftAppNotes: (draft: { appNotes?: AppNote[] }, appNotes: AppNote[]) => ({
    ...draft,
    appNotes,
  }),
  useCrossProjectRequests: () => ({}),
  useOpenChat: () => ({ chat: { messages: [{ role: 'assistant', content: lastMessage }] } }),
  useChats: () => ({
    activeLLMConfig: {},
    getChatLiveState: () => ({ isSending: false }),
    getEffectiveChatSettings: () => ({}),
    getDraftState: (owner: ChatContext) => work.drafts.get(getChatContextKey(owner)) ?? {},
    updateDraftState: (
      owner: ChatContext,
      update: (draft: { appNotes?: AppNote[] }) => { appNotes?: AppNote[] },
    ) => {
      const key = getChatContextKey(owner)
      work.drafts.set(key, update(work.drafts.get(key) ?? {}))
    },
  }),
  chatClosure: () => ({ locked: false }),
  useCredentialCaptures: () => ({ captures: [] }),
  FEATURE_REQUEST_COMPOSER_HINT: '',
  FEATURE_REQUEST_OPEN_FULL_LABEL: 'Open the full request',
  canStartFeatureRequestAgain: () => work.retryable,
  hiddenFeatureRequestIntro: (messages: unknown) => messages,
  useIncomingFeatureRequest: () => {
    const [replyStatus, setReplyStatus] = useState<string>()
    const status = replyStatus ?? work.requestStatus
    const chatContextId = work.chatContextId
    const request = useMemo(
      () => ({
        id: 'request',
        status,
        updatedAt: '2026-10-18T12:00:00.000Z',
        targetProjectId: 'receiver',
        requestedBy: { fromProjectId: 'sender' },
        handling: {
          work: chatContextId
            ? { mode: 'chat', chatContextId }
            : { mode: 'process', processRunId: 'linked-process' },
        },
      }),
      [chatContextId, status],
    )
    return {
      request,
      startAgain: async () => {
        await work.startAgain()
        setReplyStatus('in_progress')
      },
    }
  },
  useFiles: () => ({ paths: [], files: [] }),
  // Model the shared hook's current contract: either source can set activity,
  // including a delayed snapshot that lands after a matching socket event.
  usePendingToolGrants: (chat: ChatContext) => {
    const chatContextId = getChatContextKey(chat)
    const [isRunActive, setActive] = useState(false)
    useEffect(() => {
      let mounted = true
      void work.readTurn({ query: { chatContextId } }).then(({ data }) => {
        if (mounted) setActive(data.active)
      })
      const off = ws.on('completion:turn', (event) => {
        if (event.chatContextId === chatContextId) setActive(event.active)
      })
      return () => {
        mounted = false
        off()
      }
    }, [chatContextId])
    return { grants: [], isRunActive }
  },
  useTools: () => ({}),
  buildChatPromptVariables: vi.fn(),
  formatChatTitle: vi.fn(),
  useProjects: () => ({ projects: [] }),
  useProjectsGroups: () => ({ getGroupById: () => undefined }),
  useReferences: () => ({ canonicalize: (text: string) => text }),
  useStories: () => ({}),
  useProcessRun: (id?: string) => ({
    run: id === 'linked-process' ? { status: work.processStatus } : undefined,
    cancel: work.cancelProcess,
  }),
  useProcessRuns: () => ({ runs: [] }),
  useActiveProject: () =>
    work.appAuth ? { project: { id: 'receiver', metadata: { hasApp: true } } } : {},
  useFeatureRequestStart: (_request: unknown, decision: { startAgain: () => Promise<void> }) => ({
    onStartAgain: decision.startAgain,
  }),
  useProjectWorkLaunch: () => ({}),
}))

// Observe the desktop wrapper's contract with the shared chat body, including
// paths that can dispatch without going through the visible composer.
vi.mock('thefactory-ui/web', () => ({
  ChatBody: (props: ChatBodyProps) => (
    <>
      {props.header}
      {props.messages.map((message) => (
        <p key={String(message.content)}>{String(message.content)}</p>
      ))}
      {props.onDeleteLastMessage && <button>Delete last message</button>}
      {props.onRestartTurn && <button>Restart turn</button>}
      {props.canSend && <button>Send</button>}
      {props.pendingQueue && <button>Send queued messages</button>}
      <button onClick={() => void props.onSend('Follow up', [])}>Invoke send callback</button>
      {props.inputProps?.onPointAtApp && (
        <button onClick={() => props.inputProps?.onPointAtApp?.()}>
          Point at {props.inputProps.appName}
        </button>
      )}
      {props.inputProps?.appNotes?.length ? (
        <button
          onClick={() =>
            void props.onSend('Review this', [], { appNotes: props.inputProps?.appNotes })
          }
        >
          Send with snapshot
        </button>
      ) : null}
      {props.inputProps?.appNotes?.length ? (
        <button
          onClick={async () => {
            const sent = await props.onSend('', [], { appNotes: props.inputProps?.appNotes })
            work.sendResult(sent)
            if (sent !== false && props.inputProps?.clearOnSend) {
              props.inputProps?.onChangeAppNotes?.([])
            }
          }}
        >
          Send notes only
        </button>
      ) : null}
      {props.inputProps?.videoAttachments ? (
        <button onClick={() => props.inputProps?.videoAttachments?.onChangeComposerNotes?.([])}>
          Clip notes {props.inputProps.videoAttachments.composerNotes?.length ?? 'none'}
        </button>
      ) : null}
      {props.inputProps?.recordings?.map((ref) => (
        <button key={ref.bundle} onClick={() => props.inputProps?.onChangeRecordings?.([])}>
          Remove {ref.clip}
        </button>
      ))}
      {props.inputOverride}
      {props.leadingContent}
    </>
  ),
  Button: ({ children, onClick, disabled }: React.ComponentProps<'button'>) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  IncomingFeatureRequestCard: ({
    request,
    onStartAgain,
  }: {
    request: { status: string }
    onStartAgain: () => Promise<void>
  }) =>
    request.status === 'failed' && work.retryable ? (
      <button onClick={() => void onStartAgain()}>Start again</button>
    ) : null,
  StartWorkDialog: () => null,
  useReferenceRenderer: () => vi.fn(),
  useChatContextLastRead: () => ({}),
}))

function ReceiverRunningBadge(): React.JSX.Element | null {
  return useRequestBadgeCounts().has('receiver') ? <span>Receiver running</span> : null
}

describe('Feature-request chat read-only cancellation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    work.drafts.clear()
    work.pointing = undefined
    work.messageRoute = 'send'
    work.send.mockReset()
    work.appAuth = undefined
    work.listRequests.mockReset().mockResolvedValue({ data: [] })
    work.processStatus = 'running'
    work.requestStatus = 'in_progress'
    work.retryable = true
    work.chatContextId = undefined
    work.readTurn.mockReset().mockResolvedValue({ data: { active: false } })
    work.readCliRuns.mockReset().mockResolvedValue({ data: [] })
  })

  it('keeps a note made by pointing in the chat that made it, and forwards it on explicit send', () => {
    work.appAuth = 'first-test-session'
    work.processStatus = 'idle'
    const first: ChatContext = { type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'first' }
    const second: ChatContext = { ...first, topicId: 'second' }
    const { rerender } = render(<ChatBodyForContext context={first} />)
    expect(screen.getByRole('button', { name: 'Point at Receiver app' })).toBeVisible()
    act(() => work.pointing?.onChangeNotes([snapshotNote]))
    expect(work.send).not.toHaveBeenCalled()
    expect(work.drafts.get(getChatContextKey(first))?.appNotes).toEqual([snapshotNote])

    rerender(<ChatBodyForContext context={second} />)
    expect(work.pointing?.notes).toEqual([])
    expect(screen.queryByRole('button', { name: 'Send with snapshot' })).not.toBeInTheDocument()
    rerender(<ChatBodyForContext context={first} />)
    expect(work.pointing?.notes).toEqual([snapshotNote])
    fireEvent.click(screen.getByRole('button', { name: 'Send with snapshot' }))
    expect(work.send).toHaveBeenCalledExactlyOnceWith('Review this', [], {
      appNotes: [snapshotNote],
    })
  })

  it('keeps notes through a failed send and a newer note through a slow one', async () => {
    work.appAuth = 'test-session'
    work.processStatus = 'idle'
    const first: ChatContext = { type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'first' }
    const second: ChatContext = { ...first, topicId: 'second' }
    const firstKey = getChatContextKey(first)
    const picked: AppNote = {
      id: 'element-note',
      projectId: 'receiver',
      targets: [{ kind: 'element', selector: '#status', outerHtml: '<p id="status">Ready</p>' }],
      comment: 'Check this status',
    }
    const { rerender } = render(<ChatBodyForContext context={first} />)
    act(() => work.pointing?.onChangeNotes([picked]))
    rerender(<ChatBodyForContext context={first} />)
    work.send.mockResolvedValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: 'Send notes only' }))
    await waitFor(() => expect(work.sendResult).toHaveBeenCalledWith(false))
    expect(work.send).toHaveBeenCalledWith('', [], { appNotes: [picked] })
    expect(work.drafts.get(firstKey)?.appNotes).toEqual([picked])

    let complete!: (sent: boolean) => void
    work.send.mockImplementationOnce(() => new Promise<boolean>((resolve) => (complete = resolve)))
    fireEvent.click(screen.getByRole('button', { name: 'Send notes only' }))
    const later = { ...picked, id: 'later' }
    act(() => work.pointing?.onChangeNotes([...(work.pointing?.notes ?? []), later]))
    rerender(<ChatBodyForContext context={second} />)
    await act(async () => complete(true))
    expect(work.sendResult).toHaveBeenLastCalledWith(true)
    expect(work.drafts.get(firstKey)?.appNotes).toContainEqual(later)
    expect(work.drafts.has(getChatContextKey(second))).toBe(false)

    work.messageRoute = 'decision-note'
    rerender(<ChatBodyForContext context={first} />)
    expect(work.pointing?.enabled).toBe(false)
    expect(work.pointing?.notes).toEqual([])
    expect(screen.queryByRole('button', { name: /^Point at/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send notes only' })).not.toBeInTheDocument()
    expect(work.drafts.get(firstKey)?.appNotes).toContainEqual(later)
  })

  it('shows the draft’s recordings in the composer, and keeps their changes in that chat’s draft', () => {
    work.processStatus = 'idle'
    const assistant: ChatContext = { type: 'GENERAL', timestamp: '2026-12-09T10:00:00.000Z' }
    const key = getChatContextKey(assistant)
    work.drafts.set(key, { recordings: [recording] })
    const { rerender } = render(<ChatBodyForContext context={assistant} />)
    fireEvent.click(screen.getByRole('button', { name: `Remove ${recording.clip}` }))
    expect(work.drafts.get(key)?.recordings).toEqual([])
    rerender(<ChatBodyForContext context={assistant} />)
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })

  it('hands the timelines the composer’s notes, and their changes back to the chat’s draft', () => {
    work.processStatus = 'idle'
    const assistant: ChatContext = { type: 'GENERAL', timestamp: '2026-12-11T10:00:00.000Z' }
    const key = getChatContextKey(assistant)
    work.drafts.set(key, { appNotes: [snapshotNote] })
    const { rerender } = render(<ChatBodyForContext context={assistant} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clip notes 1' }))
    expect(work.drafts.get(key)?.appNotes).toEqual([])
    rerender(<ChatBodyForContext context={assistant} />)
    expect(screen.getByRole('button', { name: 'Clip notes 0' })).toBeInTheDocument()
  })

  it('hands pointing the chat’s preview addresses, for the pictures of the files it opens', () => {
    work.processStatus = 'idle'
    render(<ChatBodyForContext context={{ type: 'GENERAL', timestamp: '1' }} />)
    expect(work.pointing?.getPreviewUrl).toBeTypeOf('function')
  })

  it('offers no pointing without a signed-in session', () => {
    work.appAuth = undefined
    work.processStatus = 'idle'
    render(
      <ChatBodyForContext
        context={{ type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'a' }}
      />,
    )
    expect(work.pointing?.enabled).toBe(false)
  })

  it('preserves the idle request transcript until its linked process stops', async () => {
    const { rerender } = render(<ChatBodyForContext context={context} />)

    expect(screen.getByText(lastMessage)).toBeVisible()
    expect(screen.getByText('Agent is running. Chat is read-only.')).toBeVisible()
    for (const name of ['Delete last message', 'Restart turn', 'Send', 'Send queued messages']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Invoke send callback' }))
    expect(work.send).not.toHaveBeenCalled()
    work.cancelProcess.mockImplementationOnce(async () => {
      work.processStatus = 'cancelled'
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel run' }))
    })
    expect(work.cancelProcess).toHaveBeenCalledOnce()
    expect(work.abort).not.toHaveBeenCalled()

    rerender(<ChatBodyForContext context={context} />)
    expect(screen.queryByRole('button', { name: 'Cancel run' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete last message' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Restart turn' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Send' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Invoke send callback' }))
    expect(work.send).toHaveBeenCalledWith('Follow up', [], undefined)
  })

  it.each([contextKey, linkedChatKey])(
    'does not restore Cancel after an idle event for %s and an older active read',
    async (chatContextId) => {
      work.chatContextId = chatContextId
      let resolveActive!: (result: { data: { active: boolean } }) => void
      const staleRead = new Promise<{ data: { active: boolean } }>((resolve) => {
        resolveActive = resolve
      })
      work.readTurn.mockImplementation(({ query }) =>
        query.chatContextId === chatContextId
          ? staleRead
          : Promise.resolve({ data: { active: false } }),
      )
      render(<ChatBodyForContext context={context} />)
      expect(work.readTurn).toHaveBeenCalledWith(
        expect.objectContaining({ query: { chatContextId } }),
      )

      await act(async () => emitTurn(chatContextId, true))
      expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()
      await act(async () => emitTurn(chatContextId, false))
      expect(screen.queryByRole('button', { name: 'Cancel run' })).not.toBeInTheDocument()

      await act(async () => resolveActive({ data: { active: true } }))
      expect(screen.queryByRole('button', { name: 'Cancel run' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Send' })).toBeVisible()

      await act(async () => emitTurn(chatContextId, true))
      expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()
    },
  )

  it('keeps the same-chat launch read-only and cancels that chat', async () => {
    work.chatContextId = contextKey
    render(<ChatBodyForContext context={context} />)
    await act(async () => {})
    await act(async () => emitTurn(contextKey, true))

    expect(screen.queryByRole('button', { name: 'Restart turn' })).not.toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel run' }))
    })
    expect(work.abort).toHaveBeenCalledWith({ body: { context }, throwOnError: true })
    expect(work.cancelProcess).not.toHaveBeenCalled()
  })

  it.each([
    ['completed', 'Feature request completed.', 'Review the outcome'],
    ['failed', 'Feature request failed.', 'Start again'],
    ['rejected', 'Feature request rejected.', 'Review the decision'],
  ])('shows the %s outcome and opens the full request', async (status, outcome, nextStep) => {
    const { rerender } = render(<ChatBodyForContext context={context} />)
    await act(async () => {})
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()

    // The request can finish before the linked run snapshot refreshes.
    work.requestStatus = status
    rerender(<ChatBodyForContext context={context} />)

    expect(screen.getByText(lastMessage)).toBeVisible()
    expect(screen.getByText(outcome)).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(outcome)
    expect(screen.getByRole('status')).toHaveTextContent(nextStep)
    for (const name of [
      'Cancel run',
      'Delete last message',
      'Restart turn',
      'Send',
      'Send queued messages',
    ]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Invoke send callback' }))
    expect(work.send).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Open the full request' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Full request request')
  })

  it.each([
    ['completed', 'newer', '2026-10-18T12:01:00.000Z'],
    ['failed', 'newer', '2026-10-18T12:01:00.000Z'],
    ['completed', 'equal', '2026-10-18T12:00:00.000Z'],
    ['failed', 'equal', '2026-10-18T12:00:00.000Z'],
  ])(
    'shows %s without a terminal broadcast when reconnect returns a timestamp that is %s',
    async (status, _timestampOrder, updatedAt) => {
      work.chatContextId = linkedChatKey
      let active = true
      work.readTurn.mockImplementation(async () => ({ data: { active } }))
      const running = {
        id: 'request',
        targetProjectId: 'receiver',
        requestedBy: { fromProjectId: 'sender' },
        status: 'in_progress',
        updatedAt: '2026-10-18T12:00:00.000Z',
        handling: { work: { mode: 'chat', chatContextId: linkedChatKey } },
      }
      work.listRequests.mockResolvedValue({ data: [running] })
      render(
        <>
          <ReceiverRunningBadge />
          <ChatBodyForContext context={context} />
        </>,
      )
      await screen.findByRole('button', { name: 'Cancel run' })
      expect(screen.getByText('Receiver running')).toBeVisible()
      expect(work.listRequests).toHaveBeenCalledTimes(1)
      const announcement = screen.getByRole('status')
      expect(announcement).toBeEmptyDOMElement()

      // The server finished while disconnected. The shared hook still returns in_progress.
      active = false
      work.listRequests.mockResolvedValue({
        data: [{ ...running, status, updatedAt }],
      })
      await act(async () => {
        for (const reconnect of reconnectListeners) reconnect()
      })

      await waitFor(() => expect(screen.getByText(`Feature request ${status}.`)).toBeVisible())
      expect(screen.queryByText('Receiver running')).not.toBeInTheDocument()
      expect(work.listRequests).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('status')).toBe(announcement)
      expect(screen.getByRole('button', { name: 'Open the full request' })).toBeVisible()
      for (const name of ['Cancel run', 'Send', 'Send queued messages']) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
      }
      fireEvent.click(screen.getByRole('button', { name: 'Invoke send callback' }))
      expect(work.send).not.toHaveBeenCalled()
    },
  )

  it('shows a retry confirmed by an equal-timestamp HTTP reply without a socket update', async () => {
    work.requestStatus = 'failed'
    work.processStatus = 'failed'
    const failed = {
      id: 'request',
      status: 'failed',
      targetProjectId: 'receiver',
      requestedBy: { fromProjectId: 'sender' },
      updatedAt: '2026-10-18T12:00:00.000Z',
    }
    work.listRequests.mockResolvedValue({ data: [failed] })
    render(
      <>
        <ReceiverRunningBadge />
        <ChatBodyForContext context={context} />
      </>,
    )
    await act(async () => {})
    const announcement = screen.getByRole('status')
    expect(announcement).toHaveTextContent('Feature request failed.')

    work.startAgain.mockImplementationOnce(async () => {
      work.processStatus = 'running'
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start again' }))
    })

    expect(work.startAgain).toHaveBeenCalledOnce()
    expect(announcement).toBeEmptyDOMElement()
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()
    expect(screen.getByText('Receiver running')).toBeVisible()

    // A subsequent recovery still wins the tie against the now-cached reply.
    work.listRequests.mockResolvedValue({ data: [{ ...failed, status: 'completed' }] })
    await act(async () => {
      for (const reconnect of reconnectListeners) reconnect()
    })
    expect(announcement).toHaveTextContent('Feature request completed.')
    expect(screen.queryByText('Receiver running')).not.toBeInTheDocument()
  })

  it('updates the same live region when an open request finishes, including after a retry', async () => {
    const { rerender } = render(<ChatBodyForContext context={context} />)
    await act(async () => {})

    const announcement = screen.getByRole('status')
    expect(announcement).toBeEmptyDOMElement()

    const updateStatus = (status: string): void => {
      work.requestStatus = status
      rerender(<ChatBodyForContext context={context} />)
      expect(screen.getByRole('status')).toBe(announcement)
    }

    updateStatus('failed')
    expect(announcement).toHaveTextContent('Feature request failed.')
    updateStatus('in_progress')
    expect(announcement).toBeEmptyDOMElement()
    updateStatus('failed')
    expect(announcement).toHaveTextContent('Feature request failed.')
  })

  it('uses theme token classes instead of inline styles for the finished banner', async () => {
    work.requestStatus = 'completed'
    work.processStatus = 'succeeded'
    render(<ChatBodyForContext context={context} />)
    await act(async () => {})

    const banner = screen.getByRole('button', { name: 'Open the full request' }).parentElement
    expect(banner).not.toHaveAttribute('style')
    expect(banner).toHaveClass('border-(--border-subtle)', 'bg-(--surface-muted)')
  })

  it('restores the running banner when failed work starts again', async () => {
    work.requestStatus = 'failed'
    work.processStatus = 'failed'
    const { rerender } = render(<ChatBodyForContext context={context} />)
    await act(async () => {})
    expect(screen.getByRole('status')).toHaveTextContent('Feature request failed.')

    work.requestStatus = 'in_progress'
    work.processStatus = 'running'
    rerender(<ChatBodyForContext context={context} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.queryByText('Feature request failed.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()
  })

  it('does not suggest a retry when failed work cannot be restarted', async () => {
    work.requestStatus = 'failed'
    work.processStatus = 'failed'
    work.retryable = false
    render(<ChatBodyForContext context={context} />)
    await act(async () => {})
    expect(screen.getByText('Review what happened in the full request.')).toBeVisible()
    expect(screen.queryByText(/Start again/)).not.toBeInTheDocument()
  })
})

describe('Pointing at a page from the chat', () => {
  beforeEach(() => {
    work.pointing = undefined
    work.messageRoute = 'send'
    work.appAuth = 'test-session'
    work.processStatus = 'idle'
    work.requestStatus = 'in_progress'
    work.retryable = true
    work.chatContextId = undefined
    work.readTurn.mockReset().mockResolvedValue({ data: { active: false } })
    work.readCliRuns.mockReset().mockResolvedValue({ data: [] })
    work.listRequests.mockReset().mockResolvedValue({ data: [] })
  })

  it('offers it in a project chat, with the chat’s own header', () => {
    const chat: ChatContext = { type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'pricing' }
    render(<ChatBodyForContext context={chat} header={<h2>Pricing</h2>} />)
    expect(work.pointing).toMatchObject({ context: chat, enabled: true })
    expect(screen.getByRole('heading', { name: 'Pricing' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Point at Receiver app' })).toBeVisible()
  })

  it('offers it in a group chat, which chooses its project', () => {
    render(<ChatBodyForContext context={{ type: 'GROUP', groupId: 'g' }} />)
    expect(work.pointing?.enabled).toBe(true)
  })

  it('offers none in a feature-request chat', () => {
    render(<ChatBodyForContext context={context} />)
    expect(work.pointing?.enabled).toBe(false)
  })

  it('offers none in an agent-run chat', () => {
    render(
      <ChatBodyForContext
        context={{
          type: 'AGENT_RUN_STORY',
          projectId: 'receiver',
          storyId: 'story',
          agentRunId: 'agent',
        }}
      />,
    )
    expect(work.pointing?.enabled).toBe(false)
  })

  it('offers none in a process run’s chat shown in its pipeline', () => {
    render(
      <ChatBodyForContext
        context={{ type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'step' }}
        onBackToPipeline={vi.fn()}
      />,
    )
    expect(work.pointing?.enabled).toBe(false)
  })

  it('tells pointing whether the chat’s agent turn runs, as the composer does', async () => {
    work.chatContextId = contextKey
    render(<ChatBodyForContext context={context} />)
    expect(work.pointing?.agentTurn.running).toBe(false)
    await act(async () => emitTurn(contextKey, true))
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeVisible()
    expect(work.pointing?.agentTurn.running).toBe(true)
    await act(async () => emitTurn(contextKey, false))
    expect(work.pointing?.agentTurn.running).toBe(false)
  })

  it('hands the App tab’s guard on to pointing', () => {
    const appHost = { requestOpen: vi.fn(), setOpen: vi.fn() }
    render(
      <ChatBodyForContext
        context={{ type: 'PROJECT_TOPIC', projectId: 'receiver', topicId: 'a' }}
        appHost={appHost}
      />,
    )
    expect(work.pointing?.appHost).toBe(appHost)
  })
})
