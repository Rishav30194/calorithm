import { useAuth } from '@/data/auth'
import { DataProvider } from '@/data/DataProvider'
import { type Env, parseEnv } from '@/data/env'
import { useLocalDataReady } from '@/data/startup'
import { strings } from '@/strings'

import { Skeleton } from './kit/Skeleton'
import { usePwaUpdate } from './pwa'
import { SignedIn } from './SignedIn'
import { SignIn } from './SignIn'
import { UpdateBanner } from './UpdateBanner'

const env = parseEnv(import.meta.env)

const ConfigError = ({ invalid }: { invalid: string[] }) => (
  <main className="mx-auto max-w-sm px-4 py-8">
    <h1 className="mb-2 text-title font-semibold">{strings.configError.title}</h1>
    <p className="mb-2">{strings.configError.body}</p>
    <ul className="list-disc pl-6">
      {invalid.map((name) => (
        <li key={name}>
          <code>{name}</code>
        </li>
      ))}
    </ul>
  </main>
)

const Loading = () => (
  <main className="min-h-dvh px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
    <Skeleton layout="screen" label={strings.loading} />
  </main>
)

const Configured = ({ env, onUpdate }: { env: Env; onUpdate: () => Promise<void> }) => {
  const { session, signIn } = useAuth(env)
  const ready = useLocalDataReady()
  switch (session.status) {
    case 'loading':
      return <Loading />
    case 'signed_out':
      return <SignIn onSignIn={signIn} />
    case 'signed_in':
      if (!ready) return <Loading />
      // Keyed by user, so a different user always gets a fresh database and engine.
      return (
        <DataProvider key={session.userId} env={env} userId={session.userId} loading={<Loading />}>
          <SignedIn email={session.email} onUpdate={onUpdate} />
        </DataProvider>
      )
  }
}

export const App = () => {
  // Registers the service worker on every screen, signed in or not.
  const pwa = usePwaUpdate()
  return (
    <>
      {/* Always present, so screen readers announce the banner when it appears. */}
      <div aria-live="polite">
        {pwa.available && <UpdateBanner onUpdate={pwa.update} onDismiss={pwa.dismiss} />}
      </div>
      {env.ok ? (
        <Configured env={env.env} onUpdate={pwa.update} />
      ) : (
        <ConfigError invalid={env.invalid} />
      )}
    </>
  )
}
