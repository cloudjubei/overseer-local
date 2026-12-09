import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import ProjectAppTabFallback from './ProjectAppTabFallback'

afterEach(cleanup)

describe('ProjectAppTabFallback', () => {
  it('says the app is open beside the chat while the chat shows it, not that it is missing', () => {
    render(<ProjectAppTabFallback openBesideChat error={new Error('boom')} />)
    expect(screen.getByText('App open beside the chat')).toBeTruthy()
    expect(screen.queryByText('No app to view yet')).toBeNull()
    expect(screen.queryByText('App view unavailable')).toBeNull()
  })

  it('names a failed view with its reason', () => {
    render(<ProjectAppTabFallback openBesideChat={false} error={new Error('Grant refused')} />)
    expect(screen.getByText('App view unavailable')).toBeTruthy()
    expect(screen.getByText('Grant refused')).toBeTruthy()
  })

  it('tells how to get an app when there is none yet', () => {
    render(<ProjectAppTabFallback openBesideChat={false} error={null} />)
    expect(screen.getByText('No app to view yet')).toBeTruthy()
    expect(screen.getByText(/Run a story to scaffold/)).toBeTruthy()
  })
})
