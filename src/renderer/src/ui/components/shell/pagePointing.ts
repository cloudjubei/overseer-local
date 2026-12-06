import { createContext, useContext, useEffect } from 'react'

export type PagePointingValue = {
  pointing: boolean
  setPointing: (pointing: boolean) => void
}

/** Whether a chat points at a page beside it; set by `PagePointingProvider`. */
export const PagePointingContext = createContext<PagePointingValue | null>(null)

/** True while a chat points at a page beside it; false outside a provider. */
export function usePagePointing(): boolean {
  return useContext(PagePointingContext)?.pointing ?? false
}

/** A chat says it points at a page beside it, for as long as it is mounted and pointing. */
export function useReportPagePointing(pointing: boolean): void {
  const setPointing = useContext(PagePointingContext)?.setPointing
  useEffect(() => {
    if (!setPointing || !pointing) return
    setPointing(true)
    return () => setPointing(false)
  }, [setPointing, pointing])
}
