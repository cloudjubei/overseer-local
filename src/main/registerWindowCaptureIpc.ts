import { randomUUID } from 'node:crypto'
import {
  desktopCapturer,
  ipcMain,
  screen,
  session,
  shell as electronShell,
  systemPreferences,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from 'electron'
import IPC_HANDLER_KEYS from '../preload/ipcHandlersKeys'
import type { ScreenAccessStatus } from '../preload/windowCaptureTypes'
import { createWindowCapture, displayMediaChoice, documentURL } from './windowCapture'
import {
  SCREEN_RECORDING_SETTINGS_URL,
  WINDOW_CAPTURE_PERMIT_TTL_MS,
  WINDOW_CAPTURE_REQUEST_PATTERN,
} from './windowCaptureConstants'
import type { WindowCapture } from './windowCaptureTypes'

type TrackedWindow = {
  window: BrowserWindow
  shell: string
  capture: WindowCapture
  permit?: { request: string; secret: string; expires: number }
}

type WindowCaptureIpc = {
  watch: (window: BrowserWindow, shellURL: string) => void
}

/**
 * Wires capture of the Overseer window itself: the display-media handler that
 * serves the shell its own window as a video source, the macOS Screen
 * Recording status and settings pane, and a one-shot still of the whole window.
 */
export function registerWindowCaptureIpc({
  platform = process.platform,
}: { platform?: NodeJS.Platform } = {}): WindowCaptureIpc {
  let tracked: TrackedWindow | undefined

  const live = (): TrackedWindow | undefined =>
    tracked && !tracked.window.isDestroyed() && !tracked.window.webContents.isDestroyed()
      ? tracked
      : undefined

  function authorized(event: IpcMainInvokeEvent): TrackedWindow {
    const current = live()
    if (!current) throw new Error('The Overseer window is closed.')
    const wc = current.window.webContents
    if (
      event.sender !== wc ||
      !event.senderFrame ||
      event.senderFrame !== wc.mainFrame ||
      documentURL(event.senderFrame.url) !== current.shell
    ) {
      throw new Error('Only the Overseer window can ask for this.')
    }
    return current
  }

  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    const current = live()
    const choice = displayMediaChoice(
      request,
      current && {
        mainFrame: current.window.webContents.mainFrame,
        shell: current.shell,
        mediaSourceId: current.window.getMediaSourceId(),
        shown: current.window.isVisible() && !current.window.isMinimized(),
      },
    )
    const refuse = (): void => {
      try {
        callback({})
      } catch {
        return
      }
    }
    if (!choice) return refuse()
    const video = await desktopCapturer
      .getSources({
        types: ['window'],
        thumbnailSize: { width: 0, height: 0 },
        fetchWindowIcons: false,
      })
      .then(
        (sources) => sources.find((source) => source.id === choice.sourceId),
        () => undefined,
      )
    if (!video) return refuse()
    callback(choice.audio && request.frame ? { video, audio: request.frame } : { video })
  })

  ipcMain.handle(IPC_HANDLER_KEYS.SCREEN_ACCESS, (event): ScreenAccessStatus => {
    authorized(event)
    return platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted'
  })
  ipcMain.handle(IPC_HANDLER_KEYS.SCREEN_ACCESS_OPEN_SETTINGS, async (event) => {
    authorized(event)
    if (platform === 'darwin') await electronShell.openExternal(SCREEN_RECORDING_SETTINGS_URL)
  })
  ipcMain.handle(IPC_HANDLER_KEYS.WINDOW_CAPTURE_AUTHORIZE, (event, id: unknown) => {
    const current = authorized(event)
    if (typeof id !== 'string' || !WINDOW_CAPTURE_REQUEST_PATTERN.test(id)) {
      throw new Error('Invalid window capture request.')
    }
    const secret = randomUUID()
    current.permit = {
      request: id,
      secret,
      expires: performance.now() + WINDOW_CAPTURE_PERMIT_TTL_MS,
    }
    return secret
  })
  ipcMain.handle(IPC_HANDLER_KEYS.WINDOW_CAPTURE, (event, ...args: unknown[]) => {
    const current = authorized(event)
    const permit = current.permit
    if (args.length !== 2 || !permit || args[0] !== permit.request || args[1] !== permit.secret) {
      throw new Error('Invalid window capture permit.')
    }
    current.permit = undefined
    if (performance.now() >= permit.expires) throw new Error('Window capture permit expired.')
    return current.capture.capture(permit.request)
  })
  ipcMain.handle(IPC_HANDLER_KEYS.WINDOW_CAPTURE_CANCEL, (event, id: unknown) => {
    const current = authorized(event)
    if (current.permit?.request === id) current.permit = undefined
    current.capture.cancel(id)
  })

  return {
    watch(window: BrowserWindow, shellURL: string): void {
      const shell = documentURL(shellURL)
      const wc = window.webContents
      let generation = 0
      const invalidate = (): void => {
        generation += 1
        if (tracked?.window === window) tracked.permit = undefined
      }
      window.on('hide', invalidate)
      window.on('minimize', invalidate)
      window.on('resize', invalidate)
      window.on('move', invalidate)
      window.on('blur', invalidate)
      wc.on('did-start-navigation', invalidate)
      wc.on('did-navigate-in-page', invalidate)
      wc.on('zoom-changed', invalidate)
      wc.on('render-process-gone', invalidate)
      window.on('closed', () => {
        if (tracked?.window === window) tracked = undefined
      })
      const capture = createWindowCapture({
        inspect: () => {
          if (
            tracked?.window !== window ||
            window.isDestroyed() ||
            wc.isDestroyed() ||
            !window.isVisible() ||
            window.isMinimized() ||
            documentURL(wc.getURL()) !== shell
          )
            throw new Error('The Overseer window is not visible.')
          if (!window.isFocused())
            throw new Error(
              'Overseer needs to be the active window to take a picture. Click it and try again.',
            )
          const { width, height } = window.getContentBounds()
          return {
            generation,
            view: {
              width,
              height,
              scale: screen.getDisplayMatching(window.getBounds()).scaleFactor,
            },
          }
        },
        sample: async () => {
          const image = await wc.capturePage()
          return image.toPNG({
            scaleFactor: screen.getDisplayMatching(window.getBounds()).scaleFactor,
          })
        },
      })
      tracked = { window, shell, capture }
    },
  }
}
