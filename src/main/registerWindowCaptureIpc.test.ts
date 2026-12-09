// @vitest-environment node
import { EventEmitter } from 'node:events'
import type { BrowserWindow } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import keys from '../preload/ipcHandlersKeys'
import { registerWindowCaptureIpc } from './registerWindowCaptureIpc'
import { SCREEN_RECORDING_SETTINGS_URL } from './windowCaptureConstants'

const { handlers, electron } = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  electron: {
    displayMedia: undefined as undefined | ((...args: unknown[]) => unknown),
    getSources: undefined as unknown as ReturnType<typeof import('vitest').vi.fn>,
    getMediaAccessStatus: undefined as unknown as ReturnType<typeof import('vitest').vi.fn>,
    openExternal: undefined as unknown as ReturnType<typeof import('vitest').vi.fn>,
  },
}))
vi.mock('electron', () => ({
  ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
  screen: { getDisplayMatching: () => ({ scaleFactor: 2 }) },
  session: {
    defaultSession: {
      setDisplayMediaRequestHandler: (handler) => {
        electron.displayMedia = handler
      },
    },
  },
  desktopCapturer: { getSources: (...args: unknown[]) => electron.getSources(...args) },
  systemPreferences: {
    getMediaAccessStatus: (...args: unknown[]) => electron.getMediaAccessStatus(...args),
  },
  shell: { openExternal: (...args: unknown[]) => electron.openExternal(...args) },
}))

const shell = 'file:///overseer/index.html'
const id = '00000000-0000-4000-8000-000000000000'

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function fixture(platform: NodeJS.Platform = 'darwin') {
  const image = Buffer.alloc(24)
  image.write('89504e470d0a1a0a', 0, 'hex')
  image.write('IHDR', 12)
  image.writeUInt32BE(600, 16)
  image.writeUInt32BE(400, 20)
  const toPNG = vi.fn(() => image)
  const wc = Object.assign(new EventEmitter(), {
    mainFrame: { url: `${shell}#/chat`, frames: [] as unknown[] },
    isDestroyed: vi.fn(() => false),
    getURL: () => `${shell}#/chat`,
    capturePage: vi.fn(async () => ({ toPNG })),
  })
  const win = Object.assign(new EventEmitter(), {
    webContents: wc,
    isDestroyed: vi.fn(() => false),
    isVisible: vi.fn(() => true),
    isFocused: vi.fn(() => true),
    isMinimized: vi.fn(() => false),
    getContentBounds: () => ({ width: 300, height: 200 }),
    getBounds: () => ({}),
    getMediaSourceId: vi.fn(() => 'window:42:0'),
  })
  const ipc = registerWindowCaptureIpc({ platform })
  ipc.watch(win as unknown as BrowserWindow, shell)
  const event = { sender: wc, senderFrame: wc.mainFrame }
  const call = (key: string, ...args: unknown[]): unknown => handlers.get(key)!(...args)
  const capture = (...args: unknown[]): unknown => call(keys.WINDOW_CAPTURE, ...args)
  const authorize = (...args: unknown[]): unknown => call(keys.WINDOW_CAPTURE_AUTHORIZE, ...args)
  const captureFromPreload = (): unknown => capture(event, id, authorize(event, id))
  const source = { id: 'window:42:0', name: 'Overseer' }
  const request = {
    frame: wc.mainFrame,
    videoRequested: true,
    audioRequested: false,
    userGesture: true,
    securityOrigin: 'file://',
  }
  const displayMedia = async (req: object = request): Promise<unknown> => {
    const callback = vi.fn()
    await electron.displayMedia!(req, callback)
    expect(callback).toHaveBeenCalledOnce()
    return callback.mock.calls[0][0]
  }
  return {
    wc,
    win,
    ipc,
    event,
    call,
    capture,
    authorize,
    captureFromPreload,
    source,
    request,
    displayMedia,
    toPNG,
  }
}

beforeEach(() => {
  handlers.clear()
  electron.displayMedia = undefined
  electron.getSources = vi.fn(async () => [
    { id: 'window:7:0', name: 'Other' },
    { id: 'window:42:0', name: 'Overseer' },
  ])
  electron.getMediaAccessStatus = vi.fn(() => 'denied')
  electron.openExternal = vi.fn(async () => undefined)
})

describe('display media for the Overseer window', () => {
  it('registers the window capture and screen access channels', () => {
    registerWindowCaptureIpc()
    expect(new Set(handlers.keys())).toEqual(
      new Set([
        keys.WINDOW_CAPTURE_AUTHORIZE,
        keys.WINDOW_CAPTURE,
        keys.WINDOW_CAPTURE_CANCEL,
        keys.SCREEN_ACCESS,
        keys.SCREEN_ACCESS_OPEN_SETTINGS,
      ]),
    )
    expect(electron.displayMedia).toBeTypeOf('function')
  })

  it('serves the requesting window its own window source, video only', async () => {
    const f = fixture()
    const streams = await f.displayMedia()
    expect(streams).toEqual({ video: { id: 'window:42:0', name: 'Overseer' } })
    expect(electron.getSources).toHaveBeenCalledWith({
      types: ['window'],
      thumbnailSize: { width: 0, height: 0 },
      fetchWindowIcons: false,
    })
  })

  it('adds the window frame audio only when asked', async () => {
    const f = fixture()
    const streams = await f.displayMedia({ ...f.request, audioRequested: true })
    expect(streams).toEqual({ video: f.source, audio: f.wc.mainFrame })
  })

  it('refuses without a gesture, from another frame or when the window is hidden', async () => {
    const f = fixture()
    expect(await f.displayMedia({ ...f.request, userGesture: false })).toEqual({})
    expect(await f.displayMedia({ ...f.request, frame: { url: shell } })).toEqual({})
    f.win.isMinimized.mockReturnValueOnce(true)
    expect(await f.displayMedia()).toEqual({})
    f.win.isVisible.mockReturnValueOnce(false)
    expect(await f.displayMedia()).toEqual({})
    expect(electron.getSources).not.toHaveBeenCalled()
  })

  it('refuses once the window is closed or destroyed', async () => {
    const f = fixture()
    f.win.isDestroyed.mockReturnValueOnce(true)
    expect(await f.displayMedia()).toEqual({})
    f.win.emit('closed')
    expect(await f.displayMedia()).toEqual({})
    expect(electron.getSources).not.toHaveBeenCalled()
  })

  it('refuses when the window source is not listed or the listing fails', async () => {
    const f = fixture()
    electron.getSources.mockResolvedValueOnce([{ id: 'window:7:0', name: 'Other' }])
    expect(await f.displayMedia()).toEqual({})
    electron.getSources.mockRejectedValueOnce(new Error('denied'))
    expect(await f.displayMedia()).toEqual({})
  })
})

describe('display media refusals as Electron answers them', () => {
  const refusing = (): ReturnType<typeof vi.fn> =>
    vi.fn((streams: object) => {
      if (!('video' in streams)) {
        throw new TypeError('Video was requested, but no video stream was provided')
      }
    })

  it('refuses once and settles when Electron throws on a refusal', async () => {
    const f = fixture()
    for (const arrange of [
      () => electron.getSources.mockResolvedValueOnce([{ id: 'window:7:0', name: 'Other' }]),
      () => electron.getSources.mockRejectedValueOnce(new Error('Failed to get sources.')),
      () => f.win.isVisible.mockReturnValueOnce(false),
    ]) {
      arrange()
      const callback = refusing()
      await expect(electron.displayMedia!(f.request, callback)).resolves.toBeUndefined()
      expect(callback).toHaveBeenCalledOnce()
      expect(callback).toHaveBeenCalledWith({})
    }
  })
})

describe('screen recording access', () => {
  it('reads the macOS status and opens the Screen Recording pane', async () => {
    const f = fixture()
    expect(f.call(keys.SCREEN_ACCESS, f.event)).toBe('denied')
    expect(electron.getMediaAccessStatus).toHaveBeenCalledWith('screen')
    await f.call(keys.SCREEN_ACCESS_OPEN_SETTINGS, f.event)
    expect(electron.openExternal).toHaveBeenCalledWith(SCREEN_RECORDING_SETTINGS_URL)
  })

  it('reports granted and opens nothing outside macOS', async () => {
    const f = fixture('win32')
    expect(f.call(keys.SCREEN_ACCESS, f.event)).toBe('granted')
    await f.call(keys.SCREEN_ACCESS_OPEN_SETTINGS, f.event)
    expect(electron.getMediaAccessStatus).not.toHaveBeenCalled()
    expect(electron.openExternal).not.toHaveBeenCalled()
  })

  it('answers only the shell main frame', async () => {
    const f = fixture()
    const subframe = { ...f.event, senderFrame: {} }
    expect(() => f.call(keys.SCREEN_ACCESS, subframe)).toThrow('Overseer window')
    await expect(f.call(keys.SCREEN_ACCESS_OPEN_SETTINGS, subframe)).rejects.toThrow(
      'Overseer window',
    )
    expect(electron.openExternal).not.toHaveBeenCalled()
  })
})

describe('window still capture IPC', () => {
  it('captures the whole window with a one-shot permit from the shell main frame', async () => {
    const f = fixture()
    const subframe = { ...f.event, senderFrame: {} }
    expect(() => f.authorize(subframe, id)).toThrow('Overseer window')
    expect(() => f.capture(f.event, id)).toThrow('permit')
    expect(() => f.capture({ ...f.event, sender: {} }, id)).toThrow('Overseer window')
    expect(() => f.authorize(f.event, 'nope')).toThrow('Invalid')
    f.wc.mainFrame.url = 'https://elsewhere.test/'
    expect(() => f.authorize(f.event, id)).toThrow('Overseer window')
    f.wc.mainFrame.url = shell
    const permit = f.authorize(f.event, id)
    expect(() => f.capture(f.event, id, 'wrong')).toThrow('permit')
    expect(() => f.capture(f.event, id, permit, 'extra')).toThrow('permit')
    await expect(f.capture(f.event, id, permit)).resolves.toMatchObject({
      image: { width: 600, height: 400 },
      viewport: { width: 300, height: 200 },
    })
    expect(() => f.capture(f.event, id, permit)).toThrow('permit')
    await expect(f.captureFromPreload()).rejects.toThrow('already used')
    expect(f.wc.capturePage).toHaveBeenCalledExactlyOnceWith()
    expect(f.toPNG).toHaveBeenCalledWith({ scaleFactor: 2 })
  })

  const windowEvents = ['hide', 'minimize', 'resize', 'move', 'blur'] as const
  const contentsEvents = [
    'did-start-navigation',
    'did-navigate-in-page',
    'zoom-changed',
    'render-process-gone',
  ] as const
  const changeEvents = [
    ...windowEvents.map((name) => ['window', name] as const),
    ...contentsEvents.map((name) => ['contents', name] as const),
  ]

  it.each([['timer', 'timeout'] as const, ['ipc', 'cancel'] as const, ...changeEvents])(
    'revokes an unspent permit on %s %s',
    (source, cause) => {
      const f = fixture()
      vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] })
      try {
        const permit = f.authorize(f.event, id)
        if (source === 'timer') vi.advanceTimersByTime(1001)
        if (source === 'ipc') f.call(keys.WINDOW_CAPTURE_CANCEL, f.event, id)
        if (source === 'window') f.win.emit(cause)
        if (source === 'contents') f.wc.emit(cause)
        expect(() => f.capture(f.event, id, permit)).toThrow(/permit/i)
        expect(f.wc.capturePage).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
    },
  )

  it.each(changeEvents)(
    'discards a sample when the %s emits %s during capture',
    async (source, name) => {
      const f = fixture()
      const sample = f.wc.capturePage.getMockImplementation()!
      f.wc.capturePage.mockImplementationOnce(async () => {
        if (source === 'window') f.win.emit(name)
        else f.wc.emit(name)
        return sample()
      })
      await expect(f.captureFromPreload()).rejects.toThrow('changed')
    },
  )

  it('needs a visible, focused Overseer window', async () => {
    const f = fixture()
    f.win.isVisible.mockReturnValueOnce(false)
    await expect(f.captureFromPreload()).rejects.toThrow('not visible')
    f.win.isMinimized.mockReturnValueOnce(true)
    await expect(
      f.capture(
        f.event,
        '00000000-0000-4000-8000-000000000001',
        f.authorize(f.event, '00000000-0000-4000-8000-000000000001'),
      ),
    ).rejects.toThrow('not visible')
    f.win.isFocused.mockReturnValueOnce(false)
    await expect(
      f.capture(
        f.event,
        '00000000-0000-4000-8000-000000000002',
        f.authorize(f.event, '00000000-0000-4000-8000-000000000002'),
      ),
    ).rejects.toThrow('active window')
    expect(f.wc.capturePage).not.toHaveBeenCalled()
  })

  it('refuses every call once the window is closed', () => {
    const f = fixture()
    f.win.emit('closed')
    expect(() => f.authorize(f.event, id)).toThrow('closed')
  })
})
