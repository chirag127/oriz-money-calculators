import { Button } from '@chirag127/oriz-ui/button'
import { type ComponentType, useState } from 'react'

interface Props {
  slug: string
  name: string
  storageKey?: string
}

/* Defers Clerk and Firebase (about 160 KB gzip) until the user asks to save. */
export default function SaveScenarioLazy(props: Props) {
  const [Inner, setInner] = useState<ComponentType<Props> | null>(null)
  const [failed, setFailed] = useState(false)
  if (Inner) return <Inner {...props} />
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        import('./SaveScenario').then((m) => setInner(() => m.default)).catch(() => setFailed(true))
      }}
    >
      {failed ? 'Could not load. Retry saving to account' : 'Save scenario to account'}
    </Button>
  )
}
