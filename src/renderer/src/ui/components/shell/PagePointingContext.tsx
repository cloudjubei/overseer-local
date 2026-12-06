import { useMemo, useState, type ReactNode } from 'react'
import { PagePointingContext } from './pagePointing'

/**
 * Whether a chat points at a page beside it. While it does, the app sidebar and the chat list
 * fold away so the page gets the room.
 */
export function PagePointingProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [pointing, setPointing] = useState(false)
  const value = useMemo(() => ({ pointing, setPointing }), [pointing])
  return <PagePointingContext.Provider value={value}>{children}</PagePointingContext.Provider>
}
