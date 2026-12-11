// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAIN_WINDOW_FRAMES } from './mainWindowConstants'

describe('the app window’s frames', () => {
  it('give no frame Node or a webview, so a frame showing an attached file gets nothing of Electron', () => {
    expect(MAIN_WINDOW_FRAMES).toEqual({
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      nodeIntegrationInWorker: false,
      webviewTag: false,
    })
  })

  it('are what the app window opens with', () => {
    const main = readFileSync(join(__dirname, 'index.ts'), 'utf8')
    expect(main).toMatch(/webPreferences: \{\s*\.\.\.MAIN_WINDOW_FRAMES,/)
  })
})
