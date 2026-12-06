import { act, cleanup, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { PagePointingProvider } from './PagePointingContext'
import { usePagePointing, useReportPagePointing } from './pagePointing'

afterEach(cleanup)

function Reader(): React.JSX.Element {
  return <p>{usePagePointing() ? 'pointing' : 'not pointing'}</p>
}

function Chat({ on }: { on: boolean }): null {
  useReportPagePointing(on)
  return null
}

let setOn: (on: boolean) => void = () => {}
let setShown: (shown: boolean) => void = () => {}

function Host(): React.JSX.Element {
  const [on, setOnState] = useState(false)
  const [shown, setShownState] = useState(true)
  setOn = setOnState
  setShown = setShownState
  return (
    <PagePointingProvider>
      <Reader />
      {shown ? <Chat on={on} /> : null}
    </PagePointingProvider>
  )
}

describe('PagePointingContext', () => {
  it('says a chat points while it reports so, and stops when it stops or goes', () => {
    render(<Host />)
    expect(screen.getByText('not pointing')).toBeInTheDocument()
    act(() => setOn(true))
    expect(screen.getByText('pointing')).toBeInTheDocument()
    act(() => setOn(false))
    expect(screen.getByText('not pointing')).toBeInTheDocument()
    act(() => setOn(true))
    act(() => setShown(false))
    expect(screen.getByText('not pointing')).toBeInTheDocument()
  })

  it('reads as not pointing outside a provider, where a report goes nowhere', () => {
    render(
      <>
        <Reader />
        <Chat on />
      </>,
    )
    expect(screen.getByText('not pointing')).toBeInTheDocument()
  })
})
