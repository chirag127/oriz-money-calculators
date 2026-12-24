import { Badge } from '@chirag127/oriz-shell/ui/badge'
import { Button } from '@chirag127/oriz-shell/ui/button'
import { Card, CardContent } from '@chirag127/oriz-shell/ui/card'
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth, useUser } from '@clerk/clerk-react'
import { useEffect, useState } from 'react'
import { deleteScenario, listScenarios, type Scenario } from '~/lib/scenarios'
import { restoreScenarioDraft } from '~/lib/scenarioDraft'
import ClerkProvider from './auth/ClerkProvider'

/*
 * Account panel — Clerk identity + the signed-in user's saved scenarios from
 * Firestore (keyed by Clerk user id). Public site never routes through this;
 * it is the one gated surface.
 */
function ScenarioList() {
  const { userId } = useAuth()
  const [rows, setRows] = useState<Scenario[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [restoreErr, setRestoreErr] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let live = true
    listScenarios(userId)
      .then((r) => live && setRows(r))
      .catch(() => live && setErr('Could not load saved scenarios.'))
    return () => {
      live = false
    }
  }, [userId])

  async function remove(id: string) {
    if (!userId) return
    await deleteScenario(userId, id)
    setRows((prev) => prev?.filter((r) => r.id !== id) ?? null)
  }

  function restore(s: Scenario) {
    setRestoreErr(null)
    if (!window.confirm(`Restore "${s.name}" and replace this device's ${s.slug} calculator draft?`)) return
    try {
      const destination = restoreScenarioDraft(s, window.localStorage)
      window.location.assign(destination)
    } catch (error) {
      setRestoreErr(error instanceof Error ? error.message : 'Could not restore saved inputs. Your draft was not changed.')
    }
  }

  if (err) return <p className="ap-note ap-err">{err}</p>
  if (rows === null) return <p className="ap-note">Loading saved scenarios…</p>
  if (rows.length === 0)
    return (
      <p className="ap-note">
        No saved scenarios yet. Open any calculator and press <strong>Save</strong> to keep it here.
      </p>
    )

  return (
    <div className="space-y-3">
      {restoreErr && <p className="ap-note ap-err" role="alert">{restoreErr}</p>}
      <ul className="grid gap-2">
      {rows.map((s) => (
        <li key={s.id}>
          <Card size="sm">
            <CardContent className="flex-row flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="break-words font-semibold text-foreground">{s.name}</span>
                <Badge variant="secondary">{s.slug}</Badge>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => restore(s)} aria-label={`Restore & open ${s.name}`}>
                Restore &amp; open
              </Button>
              <Button type="button" variant="destructive" size="xs" onClick={() => remove(s.id)}>
                Delete
              </Button>
            </CardContent>
          </Card>
        </li>
      ))}
      </ul>
    </div>
  )
}

export default function ClerkAccountPanel() {
  return (
    <ClerkProvider>
      <div className="space-y-4">
        <SignedOut>
          <p className="text-xl font-bold tracking-tight">Sign in to save scenarios</p>
          <p className="text-sm text-muted-foreground">
            The calculators work fully without an account. Signing in only lets you save a
            computation and re-open it on any device — one account across every oriz site.
          </p>
          <SignInButton mode="modal">
            <Button type="button" size="lg">
              Sign in / create account
            </Button>
          </SignInButton>
        </SignedOut>

        <SignedIn>
          <div className="flex items-center gap-3">
            <UserButton />
            <SignedInName />
          </div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Saved scenarios
          </p>
          <ScenarioList />
        </SignedIn>
      </div>
    </ClerkProvider>
  )
}

function SignedInName() {
  const { user } = useUser()
  const name = user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? 'Signed in'
  return <span className="font-semibold text-foreground">{name}</span>
}
