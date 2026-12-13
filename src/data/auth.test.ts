import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.restoreAllMocks()
})

import {
  type DeleteAccountResult,
  deleteAccountWith,
  refreshSession,
  type SignInResult,
  signOut,
  toSignInFailure,
} from './auth'

describe('signOut', () => {
  it.each([
    ['succeeds when the server accepts', async () => ({ error: null }), { ok: true }],
    [
      'reports an error the server returns',
      async () => ({ error: new AuthRetryableFetchError('Failed to fetch', 0) }),
      { ok: false },
    ],
    [
      'reports a thrown error instead of rejecting',
      async (): Promise<{ error: null }> => {
        throw new Error('subscriber failed')
      },
      { ok: false },
    ],
  ])('%s', async (_case, signOutCall, expected) => {
    expect(await signOut({ auth: { signOut: signOutCall } })).toEqual(expected)
  })
})

describe('toSignInFailure', () => {
  it.each([
    [
      'wrong credentials',
      new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
      'invalid_credentials',
    ],
    [
      'rate limiting',
      new AuthApiError('Too many requests', 429, 'over_request_rate_limit'),
      'rate_limited',
    ],
    ['a failed request', new AuthRetryableFetchError('Failed to fetch', 0), 'network'],
    ['anything else', new Error('boom'), 'unknown'],
  ])('maps %s to %s', (_case, error, failure) => {
    expect(toSignInFailure(error)).toBe(failure)
  })
})

describe('refreshSession', () => {
  it.each([
    ['true when the session was refreshed', { session: { access_token: 't' } }, null, true],
    [
      'false when the session can’t be refreshed',
      { session: null },
      new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found'),
      false,
    ],
    // Offline, the session may still be fine: let the sync retry and report offline instead.
    [
      'true when only the network failed',
      { session: null },
      new AuthRetryableFetchError('Failed to fetch', 0),
      true,
    ],
  ])('is %s', async (_case, data, error, expected) => {
    const client = { auth: { refreshSession: async () => ({ data, error }) } }
    expect(await refreshSession(client)).toBe(expected)
  })
})

describe('deleteAccountWith', () => {
  const signedIn = async () => ({ ok: true as const })
  const stillThere = async () => false

  it('signs in again with the password, then deletes the account', async () => {
    const calls: string[] = []
    const result = await deleteAccountWith({
      signIn: async (email, password) => {
        calls.push(`sign in ${email} ${password}`)
        return { ok: true }
      },
      callDelete: async () => {
        calls.push('delete')
        return { status: 204, error: null }
      },
      accountGone: stillThere,
    })('someone@example.test', 'Synthetic-Pass-1')

    expect(result).toEqual({ ok: true })
    expect(calls).toEqual(['sign in someone@example.test Synthetic-Pass-1', 'delete'])
  })

  it.each(['invalid_credentials', 'rate_limited', 'network', 'unknown'] as const)(
    'deletes nothing when the sign-in fails as %s',
    async (failure) => {
      let called = false
      const result = await deleteAccountWith({
        signIn: async () => ({ ok: false, failure }),
        callDelete: async () => {
          called = true
          return { status: 204, error: null }
        },
        accountGone: stillThere,
      })('someone@example.test', 'wrong')

      expect(result).toEqual({ ok: false, failure })
      expect(called).toBe(false)
    },
  )

  it.each([
    [403, '28000', 'not_recent'],
    [0, '', 'network'],
    [503, 'PGRST000', 'network'],
    [400, 'P0001', 'unknown'],
  ] as const)('maps a %i %s from the server to %s', async (status, code, failure) => {
    const result = await deleteAccountWith({
      signIn: signedIn,
      callDelete: async () => ({ status, error: { code, message: 'failed' } }),
      accountGone: stillThere,
    })('someone@example.test', 'Synthetic-Pass-1')
    expect(result).toEqual({ ok: false, failure })
  })

  it('reports a thrown call as unknown, since postgrest-js returns network errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await deleteAccountWith({
      signIn: signedIn,
      callDelete: async () => {
        throw new TypeError('unexpected response shape')
      },
      accountGone: stillThere,
    })('someone@example.test', 'Synthetic-Pass-1')
    expect(result).toEqual({ ok: false, failure: 'unknown' })
  })

  // A lost response, or a retry after the delete went through, still counts once the
  // account is gone.
  it.each<
    [
      string,
      () => Promise<SignInResult>,
      () => Promise<boolean | null>,
      DeleteAccountResult,
      boolean,
    ]
  >([
    [
      'succeeds when the response was lost but the account is gone',
      signedIn,
      async () => true,
      { ok: true },
      true,
    ],
    [
      'succeeds on a retry whose sign-in fails because the account is already gone',
      async () => ({ ok: false, failure: 'invalid_credentials' }),
      async () => true,
      { ok: true },
      false,
    ],
    [
      'reports the failure when it cannot tell whether the account is gone',
      signedIn,
      async () => null,
      { ok: false, failure: 'network' },
      true,
    ],
  ])('%s', async (_case, signIn, accountGone, expected, deletes) => {
    let called = false
    const result = await deleteAccountWith({
      signIn,
      callDelete: async () => {
        called = true
        return { status: 0, error: { code: '', message: 'Failed to fetch' } }
      },
      accountGone,
    })('someone@example.test', 'Synthetic-Pass-1')
    expect(result).toEqual(expected)
    expect(called).toBe(deletes)
  })
})
