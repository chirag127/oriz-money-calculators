import { Button } from '@chirag127/oriz-shell/ui/button'
import { type ComponentType, useState } from 'react'

/* Defers Clerk and Firebase (about 160 KB gzip) until the user asks to sign in. */
export default function AccountLazy() {
  const [Inner, setInner] = useState<ComponentType | null>(null)
  const [failed, setFailed] = useState(false)
  if (Inner) return <Inner />
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        import('./ClerkAccountPanel')
          .then((m) => setInner(() => m.default))
          .catch(() => setFailed(true))
      }}
    >
      {failed ? 'Could not load. Retry sign in' : 'Sign in to see saved scenarios'}
    </Button>
  )
}
