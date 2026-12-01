import { describe, expect, it, vi } from 'vitest'
import { systemBrowserSignInOpener } from './systemBrowserSignInOpener'

function fakeWindow(writeText = vi.fn(async (_text: string) => {})) {
  return { open: vi.fn(), navigator: { clipboard: { writeText } } }
}

describe('systemBrowserSignInOpener', () => {
  it('opens the page through the window, out to the system browser, its code copied first', () => {
    const win = fakeWindow()
    systemBrowserSignInOpener(win).open({ url: 'https://auth.example/device', code: 'AB-12' })
    expect(win.navigator.clipboard.writeText).toHaveBeenCalledWith('AB-12')
    expect(win.open).toHaveBeenCalledWith('https://auth.example/device', '_blank')
  })

  it('copies nothing for a page with no code, and opens it however the copy goes', async () => {
    const win = fakeWindow(vi.fn(async () => Promise.reject(new Error('denied'))))
    const opener = systemBrowserSignInOpener(win)
    opener.open({ url: 'https://auth.example/a' })
    expect(win.navigator.clipboard.writeText).not.toHaveBeenCalled()
    opener.open({ url: 'https://auth.example/b', code: 'C' })
    await Promise.resolve()
    expect(win.open).toHaveBeenCalledTimes(2)
    const bare = { open: vi.fn(), navigator: {} }
    systemBrowserSignInOpener(bare).open({ url: 'https://auth.example/c', code: 'D' })
    expect(bare.open).toHaveBeenCalledWith('https://auth.example/c', '_blank')
  })

  it('comes back through the app’s own link, and needs no press to open', () => {
    const opener = systemBrowserSignInOpener(fakeWindow())
    expect(opener.returnLink).toBe('overseer://sign-in')
    expect(opener.reserve).toBeUndefined()
  })
})
