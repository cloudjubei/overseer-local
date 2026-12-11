import type { WebPreferences } from 'electron'

/**
 * What every frame of the app window may reach: no Node in any frame or worker and no `<webview>`,
 * so an attached file, an app or a website shown in a frame gets nothing of Electron; the preload
 * reaches the page only through its isolated bridge.
 */
export const MAIN_WINDOW_FRAMES = {
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInSubFrames: false,
  nodeIntegrationInWorker: false,
  webviewTag: false,
} as const satisfies WebPreferences
