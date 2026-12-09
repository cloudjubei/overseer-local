/**
 * IPC keys retained after the backend-only cutover (2026-05). Pre-cutover
 * keys for the data-bearing managers (Projects, Stories, Chats, Files, Git,
 * LiveData, …) were retired alongside their managers in the cutover.
 */
const IPC_HANDLER_KEYS = {
  AUTH_GET: 'auth:get',
  AUTH_SET: 'auth:set',
  AUTH_CLEAR: 'auth:clear',
  APP_SNAPSHOT_AUTHORIZE: 'app-snapshot:authorize',
  APP_SNAPSHOT: 'app-snapshot:capture',
  APP_SNAPSHOT_CANCEL: 'app-snapshot:cancel',
  WINDOW_CAPTURE_AUTHORIZE: 'window-capture:authorize',
  WINDOW_CAPTURE: 'window-capture:capture',
  WINDOW_CAPTURE_CANCEL: 'window-capture:cancel',
  SCREEN_ACCESS: 'screen-access:status',
  SCREEN_ACCESS_OPEN_SETTINGS: 'screen-access:open-settings',
  SYSTEM_DICTATION_TRIGGER: 'system-dictation:trigger',
  SYSTEM_DICTATION_OPEN_SETTINGS: 'system-dictation:open-settings',
  DEEP_LINK_OPEN: 'deep-link:open',
  DEEP_LINK_LISTENING: 'deep-link:listening',
}

export default IPC_HANDLER_KEYS
