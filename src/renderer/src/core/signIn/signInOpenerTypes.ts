/** The parts of the app's window the sign-in opener uses. */
export interface SignInWindow {
  open: (url: string, target: string) => unknown
  navigator: { clipboard?: { writeText: (text: string) => Promise<void> } }
}
