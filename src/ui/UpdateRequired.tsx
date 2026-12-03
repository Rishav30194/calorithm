import { useState } from 'react'

import { strings } from '@/strings'

import { Button } from './kit/Button'

export const UpdateRequired = ({ onUpdate }: { onUpdate: () => Promise<void> }) => {
  const [pending, setPending] = useState(false)
  const update = () => {
    setPending(true)
    void onUpdate()
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-display font-semibold">{strings.update.title}</h1>
      <p>{strings.update.body}</p>
      <Button onClick={update} disabled={pending} variant="primary">
        {pending ? strings.update.updating : strings.update.button}
      </Button>
    </main>
  )
}
