export const WINDOW_CAPTURE_MAX_BYTES = 48 * 1024 * 1024
export const WINDOW_CAPTURE_MAX_EDGE = 16384
export const WINDOW_CAPTURE_MAX_PIXELS = 80_000_000
export const WINDOW_CAPTURE_TIMEOUT_MS = 3000
export const WINDOW_CAPTURE_PERMIT_TTL_MS = 1000
export const WINDOW_CAPTURE_MAX_REQUESTS = 4096
export const SCREEN_RECORDING_SETTINGS_URL =
  'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'
export const WINDOW_CAPTURE_REQUEST_PATTERN = /^[a-f0-9-]{36}$/
export const ALLOWED_MEDIA_PERMISSIONS: ReadonlySet<string> = new Set(['media', 'display-capture'])
