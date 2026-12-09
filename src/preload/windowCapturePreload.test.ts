import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WindowCaptureService } from './windowCaptureTypes'
import keys from './ipcHandlersKeys'

const { expose, invoke } = vi.hoisted(() => ({ expose: vi.fn(), invoke: vi.fn() }))
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: expose },
  ipcRenderer: { invoke },
}))

const id = '00000000-0000-4000-8000-000000000000'

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  invoke.mockResolvedValue('private-permit')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

type Listener = (event: object) => void

async function loadPreload(
  isMainFrame = true,
): Promise<{ service?: WindowCaptureService; on: (name: string) => Listener }> {
  const listen = vi.fn()
  vi.stubGlobal('window', { addEventListener: listen })
  vi.stubGlobal('navigator', { userActivation: { isActive: true } })
  vi.stubGlobal(
    'process',
    Object.assign(Object.create(process), { contextIsolated: true, isMainFrame }),
  )
  await import('./index')
  return {
    service: expose.mock.calls.find(([name]) => name === 'windowCapture')?.[1],
    on: (name) => (event) => {
      for (const [type, listener] of listen.mock.calls) if (type === name) listener(event)
    },
  }
}

const captureButton = (): HTMLButtonElement => {
  const button = document.createElement('button')
  vi.spyOn(button, 'closest').mockImplementation((selector) =>
    selector === 'button' || selector === '[data-window-capture]' ? button : null,
  )
  return button
}

describe('window capture preload', () => {
  it('exposes the window capture bridge only in the shell main frame', async () => {
    await loadPreload(false)
    expect(expose).not.toHaveBeenCalled()
    vi.resetModules()
    const { service } = await loadPreload()
    expect(service).toBeDefined()
  })

  it('reads the screen access status and opens its settings pane', async () => {
    const { service } = await loadPreload()
    invoke.mockResolvedValueOnce('granted')
    await expect(service!.screenAccess()).resolves.toBe('granted')
    await service!.openScreenSettings()
    await service!.cancel(id)
    expect(invoke.mock.calls).toEqual([
      [keys.SCREEN_ACCESS],
      [keys.SCREEN_ACCESS_OPEN_SETTINGS],
      [keys.WINDOW_CAPTURE_CANCEL, id],
    ])
  })

  it('captures only inside a trusted key press or a click on a capture button', async () => {
    const { service, on } = await loadPreload()
    const click = on('click')
    const keydown = on('keydown')
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    click({ target: captureButton(), isTrusted: false, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    const other = document.createElement('button')
    vi.spyOn(other, 'closest').mockImplementation((selector) =>
      selector === 'button' ? other : null,
    )
    click({ target: other, isTrusted: true, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    const disabled = captureButton()
    disabled.disabled = true
    click({ target: disabled, isTrusted: true, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    keydown({ isTrusted: false, repeat: false, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    keydown({ isTrusted: true, repeat: true, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    keydown({ isTrusted: true, repeat: false, eventPhase: Event.NONE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    expect(invoke).not.toHaveBeenCalled()

    keydown({ isTrusted: true, repeat: false, eventPhase: Event.BUBBLING_PHASE })
    const first = service!.capture(id)
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    await first
    click({ target: captureButton(), isTrusted: true, eventPhase: Event.BUBBLING_PHASE })
    await service!.capture(id)
    expect(invoke.mock.calls).toEqual([
      [keys.WINDOW_CAPTURE_AUTHORIZE, id],
      [keys.WINDOW_CAPTURE, id, 'private-permit'],
      [keys.WINDOW_CAPTURE_AUTHORIZE, id],
      [keys.WINDOW_CAPTURE, id, 'private-permit'],
    ])
  })

  it('refuses when the page has no transient user activation', async () => {
    const { service, on } = await loadPreload()
    vi.stubGlobal('navigator', { userActivation: { isActive: false } })
    on('keydown')({ isTrusted: true, repeat: false, eventPhase: Event.BUBBLING_PHASE })
    await expect(service!.capture(id)).rejects.toThrow('Use the shortcut')
    expect(invoke).not.toHaveBeenCalled()
  })
})
