import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { saveScenario } = vi.hoisted(() => ({ saveScenario: vi.fn() }))
vi.mock('~/lib/scenarios', () => ({ saveScenario }))
vi.mock('./auth/ClerkProvider', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))
vi.mock('@clerk/clerk-react', () => ({
  SignedIn: ({ children }: { children: React.ReactNode }) => children,
  SignedOut: () => null,
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({ userId: 'synthetic-user' }),
}))
vi.mock('@chirag127/oriz-ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button type="button" onClick={onClick} disabled={disabled}>{children}</button>
  ),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
  vi.clearAllMocks()
  document.body.replaceChildren()
})

describe('explicit account save', () => {
  for (const [base, expected] of [['/', '/account/'], ['/money/tools/', '/money/tools/account/']]) {
    it(`saves the current local draft and links to the account under ${base}`, async () => {
      vi.stubEnv('BASE_URL', base)
      saveScenario.mockResolvedValue('synthetic-scenario')
      const draft = JSON.stringify({ monthly: 1000, rate: 0, years: 3 })
      vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'oriz:finance:sip' ? draft : null })
      vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
      // Reload after setting BASE_URL so each case exercises a different build base.
      const { default: SaveScenario } = await import('./SaveScenario')
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      try {
        await act(async () => root.render(<SaveScenario slug="sip" name="SIP" storageKey="oriz:finance:sip" />))
        const button = container.querySelector('button')
        expect(button?.textContent).toBe('Save scenario to account')
        await act(async () => { button!.click() })
        expect(saveScenario).toHaveBeenCalledOnce()
        expect(saveScenario.mock.calls[0][0]).toBe('synthetic-user')
        expect(saveScenario.mock.calls[0][3]).toEqual({ monthly: 1000, rate: 0, years: 3 })
        expect(container.querySelector('a')?.getAttribute('href')).toBe(expected)
      } finally {
        await act(async () => root.unmount())
      }
    })
  }
})
