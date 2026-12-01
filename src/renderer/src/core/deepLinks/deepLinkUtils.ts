import { parseResourceLink } from 'thefactory-tools/utils'
import type { ResourceLink } from 'thefactory-tools/types'
import { SIGN_IN_RETURN_LINK } from './deepLinkConstants'
import type { DeepLinkOutcome } from './deepLinkTypes'

function isSignInReturn(text: string): boolean {
  const [path] = text.trim().split(/[?#]/)
  return path!.replace(/\/+$/, '').toLowerCase() === SIGN_IN_RETURN_LINK
}

function parseOrUndefined(text: string): ResourceLink | undefined {
  try {
    return parseResourceLink(text)
  } catch {
    return undefined
  }
}

/** Reads an `overseer://` link opened outside the app into what the app opens; a sign-in's return opens nothing, the app is only brought in front. */
export function readDeepLink(url: unknown): DeepLinkOutcome {
  const text = String(url)
  if (isSignInReturn(text)) return { kind: 'sign-in' }
  const link = parseOrUndefined(text)
  return link ? { kind: 'open', link } : { kind: 'unreadable', url: text }
}
