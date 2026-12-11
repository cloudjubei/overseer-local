import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  agentAppNoteReplies,
  attachmentFileOf,
  useAttachmentPointing,
  type AppNote,
  type AttachedHtmlFrameHost,
  type AttachmentFile,
  type AttachmentPointing,
  type ChatFileOpen,
  type ChatMessageLike,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import type { AttachmentViewerProps } from 'thefactory-ui/web'
import ChatAttachmentPage, { type ChatAttachmentHandle } from './ChatAttachmentPage'

const { viewers, showNote, onLinkNote, reload } = vi.hoisted(() => ({
  viewers: [] as AttachmentViewerProps[],
  showNote: vi.fn(),
  onLinkNote: vi.fn(),
  reload: vi.fn(),
}))

vi.mock('thefactory-ui/headless', async (importOriginal) => ({
  ...(await importOriginal<typeof import('thefactory-ui/headless')>()),
  useAttachedHtmlFrameHost: () => ({
    frame: {
      servedUrl: 'https://media.test/page.html',
      reported: 'https://acme.dev/signup',
      reportedSinceLoad: true,
      leftUnreported: false,
    },
    host: { reloadKey: 0, onFrameEvent: vi.fn(), reload } satisfies AttachedHtmlFrameHost,
  }),
  useAttachmentPointing: vi.fn(
    (options: { attachment: AttachmentFile }) =>
      ({
        attachment: options.attachment,
        title: `Pointing at ${options.attachment.title}`,
        media: { status: 'ready' },
        place: { page: 4 },
        showNote,
        onLinkNote,
        linkedNoteId: 'linked',
      }) as unknown as AttachmentPointing,
  ),
}))

vi.mock('thefactory-ui/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('thefactory-ui/web')>()),
  AttachmentViewer: (props: AttachmentViewerProps) => {
    viewers.push(props)
    return <section aria-label="Viewer">{props.bar}</section>
  },
  AttachmentPointingBar: ({
    onClose,
    onBackToFile,
    compact,
    placement,
    noteCount,
    onShowChat,
  }: {
    onClose: () => void
    onBackToFile?: () => void
    compact?: boolean
    placement?: string
    noteCount?: number
    onShowChat?: () => void
  }) => (
    <div
      role="region"
      aria-label="Bar"
      data-compact={compact ? 'yes' : 'no'}
      data-placement={placement}
    >
      <button onClick={onClose}>Stop</button>
      <button onClick={onBackToFile}>Back to the file</button>
      {onShowChat ? <button onClick={onShowChat}>Chat · {noteCount}</button> : null}
    </div>
  ),
}))

const CONTEXT: ChatContext = { type: 'GROUP', groupId: 'g' }
const HTML = attachmentFileOf('.chat-attachments/g/landing-v2.html') as AttachmentFile
const REPLY: ChatMessageLike = {
  role: 'assistant',
  content: 'There',
  appNotes: [
    {
      id: 'a',
      projectId: '',
      comment: '',
      author: 'agent',
      source: { kind: 'attachment', file: HTML.file, media: 'html' },
      targets: [{ kind: 'element', selector: 'h1', outerHtml: '<h1/>' }],
    },
  ],
}

function mount({
  pointing = true,
  fullScreen = false,
  phone = false,
  barSlot = null as HTMLElement | null,
  pointable = true,
  open = {} as Partial<ChatFileOpen>,
} = {}): {
  handle: React.RefObject<ChatAttachmentHandle | null>
  onLinkedNote: ReturnType<typeof vi.fn>
  onPointAt: ReturnType<typeof vi.fn>
  onStopPointing: ReturnType<typeof vi.fn>
  onShowChat: ReturnType<typeof vi.fn>
} {
  const onPointAt = vi.fn()
  const onStopPointing = vi.fn()
  const onShowChat = vi.fn()
  const handle = createRef<ChatAttachmentHandle>()
  const onLinkedNote = vi.fn()
  const notes: AppNote[] = []
  render(
    <ChatAttachmentPage
      open={{ attachment: HTML, fullScreen, pointing, key: 1, ...open }}
      context={CONTEXT}
      notes={notes}
      onChangeNotes={vi.fn()}
      messages={[REPLY]}
      phone={phone}
      noteCount={2}
      onShowChat={onShowChat}
      {...(pointable ? { onPointAt } : {})}
      onStopPointing={onStopPointing}
      onToggleFullScreen={vi.fn()}
      onClose={vi.fn()}
      barSlot={barSlot}
      onLinkedNote={onLinkedNote}
      handle={handle}
    />,
  )
  return { handle, onLinkedNote, onPointAt, onStopPointing, onShowChat }
}

afterEach(() => {
  cleanup()
  viewers.length = 0
  vi.mocked(useAttachmentPointing).mockClear()
  showNote.mockClear()
})

describe('ChatAttachmentPage', () => {
  it('points at the file of a group chat, the agent’s notes reply by reply, following its frame', () => {
    mount()
    expect(vi.mocked(useAttachmentPointing).mock.lastCall?.[0]).toMatchObject({
      attachment: HTML,
      context: CONTEXT,
      projectId: '',
      agentReplies: agentAppNoteReplies([REPLY]),
      pointing: true,
      frame: { servedUrl: 'https://media.test/page.html' },
    })
  })

  it('puts the bar in the slot above the composer beside the chat, Back to the file loading it again', () => {
    const slot = document.createElement('div')
    document.body.append(slot)
    const { onStopPointing } = mount({ barSlot: slot })
    expect(slot).toContainElement(screen.getByRole('region', { name: 'Bar' }))
    expect(screen.getByRole('region', { name: 'Bar' })).toHaveAttribute('data-placement', 'bottom')
    expect(screen.queryByRole('button', { name: /^Chat/ })).not.toBeInTheDocument()
    expect(viewers.at(-1)?.bar).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }))
    expect(reload).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(onStopPointing).toHaveBeenCalledOnce()
    slot.remove()
  })

  it('docks the bar under the viewer’s header over the whole screen', () => {
    mount({ fullScreen: true })
    expect(viewers.at(-1)?.bar).toBeDefined()
    expect(screen.getByRole('region', { name: 'Viewer' })).toContainElement(
      screen.getByRole('region', { name: 'Bar' }),
    )
  })

  it('is always over the whole screen on a phone, its compact bar under the file with the chat a press away', () => {
    const slot = document.createElement('div')
    document.body.append(slot)
    const { onShowChat } = mount({ phone: true, fullScreen: true, barSlot: slot })
    expect(viewers.at(-1)).toMatchObject({ fullScreen: true, phone: true })
    expect(viewers.at(-1)?.onToggleFullScreen).toBeUndefined()
    expect(viewers.at(-1)?.bar).toBeUndefined()
    const bar = screen.getByRole('region', { name: 'Bar' })
    expect(slot).toContainElement(bar)
    expect(bar).toHaveAttribute('data-compact', 'yes')
    expect(bar).toHaveAttribute('data-placement', 'bottom')
    fireEvent.click(screen.getByRole('button', { name: 'Chat · 2' }))
    expect(onShowChat).toHaveBeenCalledOnce()
    slot.remove()
  })

  it('offers no Point at it and no bar where the chat points at nothing', () => {
    mount({ pointable: false, fullScreen: true })
    expect(viewers.at(-1)?.onPointAt).toBeUndefined()
    expect(screen.queryByRole('region', { name: 'Bar' })).not.toBeInTheDocument()
  })

  it('lets the chat link a row with its mark, and tells it the link', () => {
    const { handle, onLinkedNote } = mount()
    expect(onLinkedNote).toHaveBeenCalledWith('linked')
    act(() => handle.current?.onLinkNote('b'))
    expect(onLinkNote).toHaveBeenCalledWith('b')
  })

  it('points at it from where the file stands now', () => {
    const { onPointAt } = mount({ pointing: false })
    act(() => viewers.at(-1)?.onPointAt?.())
    expect(onPointAt).toHaveBeenCalledWith({ page: 4 })
  })

  it('shows and flashes the note asked for once the file is ready, again when asked again', () => {
    mount({ open: { focus: { noteId: 'a', seq: 2 } } })
    expect(showNote).toHaveBeenCalledWith('a')
  })

  it('offers no Point at it and no bar on a note’s picture', () => {
    mount({
      open: {
        message: {
          notes: { mine: [], agent: [], drawn: [], elsewhere: 0 },
          panelNotes: { mine: [], agent: [], elsewhere: 0 },
          picture: true,
        },
      },
    })
    expect(viewers.at(-1)?.onPointAt).toBeUndefined()
    expect(viewers.at(-1)?.pointingOn).toBe(false)
    expect(screen.queryByRole('region', { name: 'Bar' })).not.toBeInTheDocument()
  })
})
