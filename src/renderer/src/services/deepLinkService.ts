/**
 * Renderer-side typed handle for the preload bridge that hands over
 * `overseer://` links opened outside the app. `onOpen` returns the
 * unsubscribe; while subscribed, the main process sends links straight
 * through instead of holding them.
 */
export type DeepLinkService = {
  onOpen: (listener: (url: string) => void) => () => void
}

/** Outside Electron (the renderer served in a browser on the fake backend) no link ever comes in. */
const NO_DEEP_LINKS: DeepLinkService = { onOpen: () => () => undefined }

export const deepLinkService: DeepLinkService = window.deepLinks
  ? { ...window.deepLinks }
  : NO_DEEP_LINKS
