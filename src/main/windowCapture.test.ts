// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  allowsMediaPermission,
  createWindowCapture,
  displayMediaChoice,
  documentURL,
} from './windowCapture'
import { WINDOW_CAPTURE_MAX_BYTES } from './windowCaptureConstants'

const id = '00000000-0000-4000-8000-000000000000'
const nextId = '00000000-0000-4000-8000-000000000001'
const png = (width = 600, height = 400, bytes = 24): Buffer => {
  const out = Buffer.alloc(bytes)
  out.write('89504e470d0a1a0a', 0, 'hex')
  out.write('IHDR', 12)
  out.writeUInt32BE(width, 16)
  out.writeUInt32BE(height, 20)
  return out
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function fixture() {
  const state = { generation: 0, view: { width: 300, height: 200, scale: 2 } }
  const sample = vi.fn(async () => png())
  const inspect = vi.fn(() => ({ ...state, view: { ...state.view } }))
  return { ...createWindowCapture({ inspect, sample }), sample, inspect, state }
}

describe('documentURL', () => {
  it('drops the route fragment only', () => {
    expect(documentURL('file:///a/index.html#/chat?x=1')).toBe('file:///a/index.html')
    expect(documentURL('http://localhost:5173/')).toBe('http://localhost:5173/')
  })
})

describe('allowsMediaPermission', () => {
  it('allows camera, microphone and display capture only', () => {
    expect(allowsMediaPermission('media')).toBe(true)
    expect(allowsMediaPermission('display-capture')).toBe(true)
    expect(allowsMediaPermission('geolocation')).toBe(false)
    expect(allowsMediaPermission('notifications')).toBe(false)
  })
})

describe('displayMediaChoice', () => {
  const mainFrame = { url: 'file:///shell/index.html#/chat' }
  const target = {
    mainFrame,
    shell: 'file:///shell/index.html',
    mediaSourceId: 'window:42:0',
    shown: true,
  }
  const request = {
    frame: mainFrame,
    videoRequested: true,
    audioRequested: false,
    userGesture: true,
  }

  it('serves the requesting window its own source without audio by default', () => {
    expect(displayMediaChoice(request, target)).toEqual({ sourceId: 'window:42:0', audio: false })
  })

  it('adds the window audio only when the page asks for it', () => {
    expect(displayMediaChoice({ ...request, audioRequested: true }, target)).toEqual({
      sourceId: 'window:42:0',
      audio: true,
    })
  })

  it.each([
    ['no tracked window', request, undefined],
    ['no user gesture', { ...request, userGesture: false }, target],
    ['no video asked', { ...request, videoRequested: false }, target],
    ['a gone frame', { ...request, frame: null }, target],
    ['a subframe', { ...request, frame: { url: 'file:///shell/index.html' } }, target],
    ['a hidden window', request, { ...target, shown: false }],
    ['a navigated shell', request, { ...target, mainFrame: { url: 'https://other.test/' } }],
    [
      'another document in the main frame',
      { ...request, frame: { url: 'https://other.test/' } },
      { ...target, mainFrame: { url: 'https://other.test/' } },
    ],
    ['no media source id', request, { ...target, mediaSourceId: '' }],
  ])('refuses %s', (_label, req, tgt) => {
    expect(displayMediaChoice(req, tgt)).toBeUndefined()
  })
})

describe('window still capture', () => {
  it('samples on demand and reports the image and window sizes', async () => {
    const f = fixture()
    expect(f.sample).not.toHaveBeenCalled()
    const result = await f.capture(id)
    expect(f.sample).toHaveBeenCalledOnce()
    expect(result.image).toEqual({ width: 600, height: 400 })
    expect(result.viewport).toEqual({ width: 300, height: 200 })
    expect(result.png).toEqual(Uint8Array.from(png()))
  })

  it('accepts a 1x bitmap too', async () => {
    const f = fixture()
    f.sample.mockResolvedValueOnce(png(300, 200))
    await expect(f.capture(id)).resolves.toMatchObject({ image: { width: 300, height: 200 } })
  })

  it('refuses malformed, replayed and concurrent requests', async () => {
    const f = fixture()
    await expect(f.capture('nope')).rejects.toThrow('Invalid')
    await expect(f.capture(42)).rejects.toThrow('Invalid')
    const first = f.capture(id)
    await expect(f.capture(nextId)).rejects.toThrow('Invalid')
    await first
    await expect(f.capture(id)).rejects.toThrow('already used')
    await expect(f.capture(nextId)).resolves.toBeDefined()
  })

  it('stops after too many requests in one window', async () => {
    const f = fixture()
    for (let n = 0; n < 4096; n += 1) {
      await f.capture(`00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`)
    }
    await expect(f.capture('ffffffff-0000-4000-8000-000000000000')).rejects.toThrow('Invalid')
  })

  it('discards a sample when the window changed or the request was cancelled', async () => {
    const f = fixture()
    f.sample.mockImplementationOnce(async () => {
      f.state.generation += 1
      return png()
    })
    await expect(f.capture(id)).rejects.toThrow('changed')
    f.sample.mockImplementationOnce(async () => {
      f.cancel(nextId)
      return png()
    })
    await expect(f.capture(nextId)).rejects.toThrow('cancelled')
  })

  it('ignores a cancel for another request', async () => {
    const f = fixture()
    f.sample.mockImplementationOnce(async () => {
      f.cancel(nextId)
      return png()
    })
    await expect(f.capture(id)).resolves.toBeDefined()
  })

  it('passes on the inspection refusal before sampling', async () => {
    const f = fixture()
    f.inspect.mockImplementationOnce(() => {
      throw new Error('The Overseer window is not visible.')
    })
    await expect(f.capture(id)).rejects.toThrow('not visible')
    expect(f.sample).not.toHaveBeenCalled()
  })

  it('times out a stalled sample and frees the window', async () => {
    vi.useFakeTimers()
    try {
      const f = fixture()
      f.sample.mockImplementationOnce(() => new Promise(() => undefined))
      const stalled = f.capture(id)
      const settled = expect(stalled).rejects.toThrow('did not answer')
      await vi.advanceTimersByTimeAsync(3001)
      await settled
      await expect(f.capture(nextId)).resolves.toBeDefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each([
    ['too short', Buffer.alloc(10)],
    ['not a png', Buffer.alloc(24)],
    ['over the byte limit', png(600, 400, WINDOW_CAPTURE_MAX_BYTES)],
    ['the wrong size', png(500, 400)],
    ['an empty image', png(0, 0)],
  ])('refuses an image that is %s', async (_label, image) => {
    const f = fixture()
    f.sample.mockResolvedValueOnce(image)
    await expect(f.capture(id)).rejects.toThrow()
  })
})
