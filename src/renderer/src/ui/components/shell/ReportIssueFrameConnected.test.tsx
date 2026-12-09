import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import type { ReportIssueFrameProps } from 'thefactory-ui/web'
import { afterEach, expect, it, vi } from 'vitest'
import { assistantPath } from '@core/chats/assistantPath'
import ReportIssueFrameConnected, { ReportIssueCommandMenu } from './ReportIssueFrameConnected'

const REPORT_CHAT = vi.hoisted(() => ({
  type: 'GENERAL' as const,
  timestamp: '2026-12-09T10:00:00.000Z',
}))
const opener = vi.hoisted(() => ({ open: vi.fn() }))

vi.mock('thefactory-ui/headless', async (importOriginal) => ({
  ...(await importOriginal<typeof import('thefactory-ui/headless')>()),
  useProjects: () => ({
    projects: [
      { id: 'acme', title: 'Acme' },
      { id: 'tools', title: 'thefactory-tools', overrides: { title: 'Tools' } },
    ],
  }),
  useProjectsGroups: () => ({ groups: [{ id: 'g1', title: 'TheFactory' }] }),
}))

vi.mock('thefactory-ui/web', async (importOriginal) => {
  const { createContext, useContext } = await import('react')
  const Frame = createContext<{ open: () => void } | null>(null)
  return {
    ...(await importOriginal<typeof import('thefactory-ui/web')>()),
    ReportIssueFrame: ({
      children,
      onOpenChat,
      project,
      projects,
      screen,
      path,
    }: ReportIssueFrameProps) => (
      <Frame.Provider value={opener}>
        <div data-testid="frame">
          {[project?.title ?? 'no project', screen ?? 'no screen'].join(' | ')}
        </div>
        <div data-testid="path">{path ?? 'window address'}</div>
        <div data-testid="projects">{projects.map((p) => p.title).join(',')}</div>
        <button onClick={() => onOpenChat(REPORT_CHAT)}>Open report chat</button>
        {children}
      </Frame.Provider>
    ),
    useReportIssueApi: () => useContext(Frame),
    CommandMenu: ({ onReportIssue }: { onReportIssue?: () => void }) =>
      onReportIssue ? <button onClick={onReportIssue}>Report an issue</button> : <p>No report</p>,
  }
})

function Where(): React.JSX.Element {
  const navigate = useNavigate()
  return (
    <>
      <p data-testid="where">{useLocation().pathname}</p>
      <button onClick={() => navigate('/assistant?tab=recent')}>Go to Assistant</button>
    </>
  )
}

function show(path: string): ReturnType<typeof render> {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ReportIssueFrameConnected>
        <Where />
        <ReportIssueCommandMenu />
      </ReportIssueFrameConnected>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  opener.open.mockReset()
})

it('wraps the shell with the project and screen shown, and every project to pick', () => {
  show('/projects/tools/chat/key')
  expect(screen.getByTestId('frame')).toHaveTextContent('Tools | Chat')
  expect(screen.getByTestId('projects')).toHaveTextContent('Acme,Tools')
})

it('names the screen by its route, not the window address of the hash router', () => {
  show('/projects/acme/files/src/a.ts?line=3')
  expect(screen.getByTestId('path')).toHaveTextContent('/projects/acme/files/src/a.ts?line=3')
})

it('names a group screen with no project', () => {
  show('/groups/g1/tickets')
  expect(screen.getByTestId('frame')).toHaveTextContent('no project | TheFactory · Tickets')
})

it('follows the screen as the person moves', () => {
  show('/projects/acme/stories')
  expect(screen.getByTestId('frame')).toHaveTextContent('Acme | Home')
  fireEvent.click(screen.getByRole('button', { name: 'Go to Assistant' }))
  expect(screen.getByTestId('frame')).toHaveTextContent('no project | Assistant')
  expect(screen.getByTestId('path')).toHaveTextContent('/assistant?tab=recent')
})

it('opens the report’s Assistant chat on its page', () => {
  show('/projects/acme/stories')
  fireEvent.click(screen.getByRole('button', { name: 'Open report chat' }))
  expect(screen.getByTestId('where')).toHaveTextContent(assistantPath(REPORT_CHAT))
})

it('offers Report an issue in the command menu, opening report mode', () => {
  show('/projects/acme/stories')
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue' }))
  expect(opener.open).toHaveBeenCalledOnce()
})

it('leaves Report an issue out of the command menu outside the frame', () => {
  render(
    <MemoryRouter>
      <ReportIssueCommandMenu />
    </MemoryRouter>,
  )
  expect(screen.getByText('No report')).toBeInTheDocument()
})
