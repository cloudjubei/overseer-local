import type { SignInPageOpener } from 'thefactory-ui/headless'
import { SIGN_IN_RETURN_LINK } from '@core/deepLinks/deepLinkConstants'
import type { SignInWindow } from './signInOpenerTypes'

/**
 * Opens a sign-in's page in the system's default browser: the window's own
 * `window.open` goes out through the main process, which hands every opened
 * address to the system. The code is copied first. The return page brings
 * the app back in front through `overseer://sign-in`.
 */
export function systemBrowserSignInOpener(win: SignInWindow): SignInPageOpener {
  return {
    open: (page) => {
      if (page.code) void win.navigator.clipboard?.writeText(page.code).catch(() => undefined)
      win.open(page.url, '_blank')
    },
    returnLink: SIGN_IN_RETURN_LINK,
  }
}
