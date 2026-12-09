import type { SnapshotSize } from './appSnapshotTypes'

export type ScreenAccessStatus = 'not-determined' | 'granted' | 'denied' | 'restricted' | 'unknown'

export type WindowSnapshot = {
  png: Uint8Array<ArrayBuffer>
  image: SnapshotSize
  viewport: SnapshotSize
}

export type WindowCaptureService = {
  screenAccess: () => Promise<ScreenAccessStatus>
  openScreenSettings: () => Promise<void>
  capture: (requestId: string) => Promise<WindowSnapshot>
  cancel: (requestId: string) => Promise<void>
}
