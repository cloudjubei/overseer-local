import type { RemoteBrowserApi } from 'thefactory-ui/headless'
import type { ChatContext } from 'thefactory-ui/headless/api'

/** Chats a run or a request writes: nobody points at a page from them. */
export const NON_POINTING_CHAT_TYPES: readonly ChatContext['type'][] = [
  'AGENT_RUN_STORY',
  'AGENT_RUN_FEATURE',
  'AGENT_RUN_TASK',
  'GROUP_AGENT_RUN_TASK',
  'FEATURE_REQUEST',
]

const noProject = (): Promise<never> => Promise.reject(new Error('Choose a project first.'))

/** The browser routes of a chat with no project chosen yet: no browsers, and none to open. */
export const IDLE_REMOTE_BROWSER_API: RemoteBrowserApi = {
  list: () => Promise.resolve([]),
  open: noProject,
  close: noProject,
  input: noProject,
  resize: noProject,
  pick: noProject,
  mark: noProject,
}
