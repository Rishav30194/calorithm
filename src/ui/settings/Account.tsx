import { useState } from 'react'

import type { SignOutControls } from '@/data/DataProvider'
import { strings } from '@/strings'

import { DeleteAccountDialog } from '../DeleteAccountDialog'
import { Button } from '../kit/Button'
import { SignOutDialog } from '../SignOutDialog'

// Signing out, and deleting the account last, set apart.
export const Account = ({ email, signOut }: { email: string; signOut: SignOutControls }) => {
  const { state } = signOut
  const busy = state.step === 'syncing' || state.step === 'deleting'
  const [deleting, setDeleting] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <p>
        <span className="text-muted">{strings.settings.signedInAs} </span>
        <span className="font-medium wrap-anywhere">{email}</span>
      </p>
      {state.step === 'failed' && (
        <p role="alert" className="text-danger">
          {strings.settings.signOutFailed}
        </p>
      )}
      <Button onClick={() => void signOut.start()} disabled={busy} className="self-start">
        {busy ? strings.settings.signingOut : strings.settings.signOut}
      </Button>
      <div className="mt-6 flex flex-col gap-2 border-t border-divider pt-6">
        <p className="text-caption text-muted">{strings.settings.deleteHint}</p>
        <Button
          onClick={() => setDeleting(true)}
          disabled={busy}
          tone="danger"
          className="self-start"
        >
          {strings.deleteAccount.open}
        </Button>
      </div>
      {deleting && (
        <DeleteAccountDialog
          email={email}
          onDelete={signOut.deleteAccount}
          onClose={() => setDeleting(false)}
        />
      )}
      {state.step === 'confirm' && (
        <SignOutDialog
          count={state.count}
          locale={navigator.language}
          onExport={signOut.unsentFile}
          onConfirm={signOut.confirm}
          onCancel={signOut.cancel}
        />
      )}
    </div>
  )
}
