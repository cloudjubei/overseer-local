import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import {
  agentAppNoteReplies,
  chatFilePointable,
  useAttachedHtmlFrameHost,
  useAttachmentPointing,
  type AppNote,
  type AttachmentPlace,
  type ChatFileOpen,
  type ChatMessageLike,
} from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'
import { AttachmentPointingBar, AttachmentViewer } from 'thefactory-ui/web'

/** What the chat does with the file open beside it: links a row with its mark. */
export type ChatAttachmentHandle = {
  onLinkNote: (id: string | null) => void
}

export type ChatAttachmentPageProps = {
  open: ChatFileOpen
  context: ChatContext
  /** The composer's notes, every file's and page's. */
  notes: AppNote[]
  onChangeNotes: (notes: AppNote[]) => void
  /** The chat's messages: the agent's notes on its replies are drawn on the file. */
  messages: readonly ChatMessageLike[]
  /** A phone, or a space too narrow for both: always over the whole screen, no pin, the bar under the file. */
  phone: boolean
  /** The composer's notes, on the phone bar's Chat button. */
  noteCount: number
  /** The phone bar's Chat button: the chat over the file. */
  onShowChat: () => void
  /** Point at it, from where the file stands now; left out where the chat points at nothing. */
  onPointAt?: (place: AttachmentPlace) => void
  /** The bar's Stop. */
  onStopPointing: () => void
  onToggleFullScreen: () => void
  onClose: () => void
  getPreviewUrl?: (path: string) => Promise<string | null>
  /** Where the pointing bar goes unless docked under the viewer's header: above the composer, or under the file on a phone. */
  barSlot: HTMLElement | null
  /** Tells the chat which note row and mark are linked now. */
  onLinkedNote: (id: string | null) => void
  handle: Ref<ChatAttachmentHandle>
}

/**
 * The file a chat has open: its viewer beside the chat or over the whole screen, Point at it in its
 * own buttons (never moving it), and the pointing bar above the composer beside the chat, under
 * the viewer's header over the whole screen, or under the file on a phone with the chat one press away. An HTML file's frame is kept here, so the bar follows
 * its page and Back to the file loads the file again.
 */
export default function ChatAttachmentPage({
  open,
  context,
  notes,
  onChangeNotes,
  messages,
  phone,
  noteCount,
  onShowChat,
  onPointAt,
  onStopPointing,
  onToggleFullScreen,
  onClose,
  getPreviewUrl,
  barSlot,
  onLinkedNote,
  handle,
}: ChatAttachmentPageProps): React.JSX.Element {
  const { frame, host } = useAttachedHtmlFrameHost()
  const agentReplies = useMemo(() => agentAppNoteReplies(messages), [messages])
  const [where, setWhere] = useState('')
  const pointable = !!onPointAt && chatFilePointable(open)
  const pointingOn = pointable && open.pointing
  const pointing = useAttachmentPointing({
    attachment: open.attachment,
    context,
    projectId: context.projectId ?? '',
    notes,
    onChangeNotes,
    agentReplies,
    pointing: pointingOn,
    ...(open.place ? { initialPlace: open.place } : {}),
    ...(frame ? { frame } : {}),
    ...(open.message ? { messageNotes: open.message.notes } : {}),
  })
  const { onLinkNote, linkedNoteId } = pointing
  useImperativeHandle(handle, () => ({ onLinkNote }), [onLinkNote])
  useEffect(() => onLinkedNote(linkedNoteId), [linkedNoteId, onLinkedNote])
  const ready = pointing.media.status === 'ready'
  const showNote = useRef(pointing.showNote)
  showNote.current = pointing.showNote
  const focus = open.focus
  useEffect(() => {
    if (ready && focus) showNote.current(focus.noteId)
  }, [ready, focus])
  const full = open.fullScreen || phone
  const docked = open.fullScreen && !phone
  const bar = pointingOn ? (
    <AttachmentPointingBar
      pointing={pointing}
      where={where}
      onClose={onStopPointing}
      onBackToFile={host.reload}
      compact={phone}
      placement={docked ? 'top' : 'bottom'}
      {...(phone ? { noteCount, onShowChat } : {})}
    />
  ) : null
  return (
    <>
      <AttachmentViewer
        pointing={pointing}
        pointingOn={pointingOn}
        {...(pointable && onPointAt ? { onPointAt: () => onPointAt(pointing.place) } : {})}
        fullScreen={full}
        {...(phone ? {} : { onToggleFullScreen })}
        onClose={onClose}
        phone={phone}
        {...(docked && bar ? { bar } : {})}
        notes={notes}
        onChangeNotes={onChangeNotes}
        {...(getPreviewUrl ? { getPictureUrl: getPreviewUrl } : {})}
        {...(open.panelStart ? { panelStart: open.panelStart } : {})}
        {...(open.message ? { panelNotes: open.message.panelNotes } : {})}
        onWhere={setWhere}
        htmlHost={host}
      />
      {!docked && bar && barSlot ? createPortal(bar, barSlot) : null}
    </>
  )
}
