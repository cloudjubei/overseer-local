import type { WindowSnapshot } from '../preload/windowCaptureTypes'
import {
  ALLOWED_MEDIA_PERMISSIONS,
  WINDOW_CAPTURE_MAX_BYTES,
  WINDOW_CAPTURE_MAX_EDGE,
  WINDOW_CAPTURE_MAX_PIXELS,
  WINDOW_CAPTURE_MAX_REQUESTS,
  WINDOW_CAPTURE_REQUEST_PATTERN,
  WINDOW_CAPTURE_TIMEOUT_MS,
} from './windowCaptureConstants'
import type {
  DisplayMediaChoice,
  DisplayMediaRequestLike,
  DisplayMediaTarget,
  WindowCapture,
  WindowCaptureDependencies,
} from './windowCaptureTypes'

/** The document part of a URL, without the route fragment. */
export const documentURL = (url: string): string => url.split('#', 1)[0]

/**
 * Session permissions the app grants. Display capture is gated again by the
 * display-media handler, which serves only the Overseer window itself.
 */
export const allowsMediaPermission = (permission: string): boolean =>
  ALLOWED_MEDIA_PERMISSIONS.has(permission)

/**
 * Decides whether a getDisplayMedia request may be served, and with what.
 * Only the tracked Overseer shell's main frame, during a user gesture, gets
 * its own window as the video; audio only when the page asked for it.
 */
export function displayMediaChoice(
  request: DisplayMediaRequestLike,
  target: DisplayMediaTarget | undefined,
): DisplayMediaChoice | undefined {
  if (
    !target ||
    !target.shown ||
    !target.mediaSourceId ||
    !request.userGesture ||
    !request.videoRequested ||
    !request.frame ||
    request.frame !== target.mainFrame ||
    documentURL(request.frame.url) !== target.shell
  )
    return undefined
  return { sourceId: target.mediaSourceId, audio: request.audioRequested }
}

const fits = (width: number, height: number): boolean =>
  Number.isSafeInteger(width) &&
  Number.isSafeInteger(height) &&
  width > 0 &&
  height > 0 &&
  width <= WINDOW_CAPTURE_MAX_EDGE &&
  height <= WINDOW_CAPTURE_MAX_EDGE &&
  width * height <= WINDOW_CAPTURE_MAX_PIXELS

function withDeadline<T>(work: Promise<T>, deadline: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('The Overseer window did not answer in time. Try again.')),
        Math.max(0, deadline - Date.now()),
      )
    }),
  ]).finally(() => clearTimeout(timer))
}

/**
 * Captures the whole Overseer window once per request id, on demand only.
 * The sample is discarded when the window changed or the request was
 * cancelled while it was taken.
 */
export function createWindowCapture({ inspect, sample }: WindowCaptureDependencies): WindowCapture {
  let active: { id: string; cancelled: boolean } | undefined
  const used = new Set<string>()
  return {
    cancel(id: unknown): void {
      if (active && active.id === id) active.cancelled = true
    },
    async capture(id: unknown): Promise<WindowSnapshot> {
      if (
        typeof id !== 'string' ||
        !WINDOW_CAPTURE_REQUEST_PATTERN.test(id) ||
        active ||
        used.size >= WINDOW_CAPTURE_MAX_REQUESTS
      ) {
        throw new Error('Invalid window capture request.')
      }
      if (used.has(id)) throw new Error('This window capture request was already used.')
      const start = inspect()
      const request = { id, cancelled: false }
      used.add(id)
      active = request
      try {
        const png = await withDeadline(sample(), Date.now() + WINDOW_CAPTURE_TIMEOUT_MS)
        if (request.cancelled) throw new Error('The window capture was cancelled.')
        if (JSON.stringify(inspect()) !== JSON.stringify(start)) {
          throw new Error('The window changed during capture. Try again.')
        }
        if (
          png.length < 24 ||
          png.length >= WINDOW_CAPTURE_MAX_BYTES ||
          png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
          png.toString('ascii', 12, 16) !== 'IHDR'
        ) {
          throw new Error('The window picture was empty or exceeds the image size limit.')
        }
        const width = png.readUInt32BE(16)
        const height = png.readUInt32BE(20)
        const { view } = start
        const matches = (scale: number): boolean =>
          Math.abs(width - view.width * scale) <= 1 && Math.abs(height - view.height * scale) <= 1
        if (!fits(width, height) || (!matches(1) && !matches(view.scale))) {
          throw new Error('The window picture did not match the window.')
        }
        return {
          png: Uint8Array.from(png),
          image: { width, height },
          viewport: { width: view.width, height: view.height },
        }
      } finally {
        active = undefined
      }
    },
  }
}
