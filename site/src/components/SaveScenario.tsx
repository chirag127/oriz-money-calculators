import { Button } from '@chirag127/oriz-ui/button'
import { SignedIn, SignedOut, SignInButton, useAuth } from '@clerk/clerk-react'
import { useState } from 'react'
import { saveScenario } from '~/lib/scenarios'
import ClerkProvider from './auth/ClerkProvider'

/*
 * Save-scenario control — the ONE Clerk-gated affordance on a calculator page.
 * Signed-out users see a subtle prompt to sign in; the calculator itself is
 * never blocked. Signed-in users write the current inputs to Firestore keyed
 * by their Clerk id.
 */
interface Props {
  slug: string
  name: string
  /** localStorage key the calculator island persists its inputs under. */
  storageKey?: string
}

function SaveInner({ slug, name, storageKey }: Props) {
  const { userId } = useAuth()
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')

  function currentInputs(): Record<string, number | string> {
    if (!storageKey || typeof localStorage === 'undefined') return {}
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as Record<string, number | string>) : {}
    } catch {
      return {}
    }
  }

  async function save() {
    if (!userId) return
    setState('saving')
    try {
      await saveScenario(
        userId,
        slug,
        `${name} · ${new Date().toLocaleDateString('en-IN')}`,
        currentInputs(),
      )
      setState('done')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="inline-flex items-center gap-3">
      <SignedOut>
        <SignInButton mode="modal">
          <Button type="button" variant="outline" size="sm">
            Sign in to save this scenario
          </Button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <Button type="button" onClick={save} disabled={state === 'saving'}>
          {state === 'done' ? 'Saved to account ✓' : state === 'saving' ? 'Saving to account…' : 'Save scenario to account'}
        </Button>
        {state === 'error' && (
          <span className="text-xs text-destructive">Save failed — retry.</span>
        )}
        {state === 'done' && (
          <a className="text-xs text-primary underline underline-offset-4" href={`${import.meta.env.BASE_URL.replace(/\/+$/, '')}/account/`}>
            See saved →
          </a>
        )}
      </SignedIn>
    </div>
  )
}

export default function SaveScenario(props: Props) {
  return (
    <ClerkProvider>
      <SaveInner {...props} />
    </ClerkProvider>
  )
}
