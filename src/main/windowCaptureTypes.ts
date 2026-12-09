import type { WindowSnapshot } from '../preload/windowCaptureTypes'

export type FrameLike = { url: string }

export type DisplayMediaRequestLike = {
  frame: FrameLike | null
  videoRequested: boolean
  audioRequested: boolean
  userGesture: boolean
}

export type DisplayMediaTarget = {
  mainFrame: FrameLike
  shell: string
  mediaSourceId: string
  shown: boolean
}

export type DisplayMediaChoice = { sourceId: string; audio: boolean }

export type WindowView = { width: number; height: number; scale: number }

export type WindowInspection = { generation: number; view: WindowView }

export type WindowCaptureDependencies = {
  inspect: () => WindowInspection
  sample: () => Promise<Buffer>
}

export type WindowCapture = {
  cancel: (id: unknown) => void
  capture: (id: unknown) => Promise<WindowSnapshot>
}
