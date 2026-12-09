/**
 * What the App tab shows when it has no app to frame: while the chat beside it shows the app, that
 * it is open there; else why the view failed, or how to get an app.
 */
export default function ProjectAppTabFallback({
  openBesideChat,
  error,
}: {
  openBesideChat: boolean
  error: Error | null
}): React.JSX.Element {
  const [title, body] = openBesideChat
    ? ['App open beside the chat', 'Close it there to use it here.']
    : error
      ? ['App view unavailable', error.message]
      : [
          'No app to view yet',
          'Run a story to scaffold this project’s app surface, then come back to this tab.',
        ]
  return (
    <div className="flex h-full items-center justify-center p-8 text-center text-(--text-secondary)">
      <div>
        <p className="text-base font-medium text-(--text-primary)">{title}</p>
        <p className="mt-2 text-sm">{body}</p>
      </div>
    </div>
  )
}
