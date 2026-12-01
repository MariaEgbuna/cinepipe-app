import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './Login'

// Signs out on this device only
const signOut = () => supabase.auth.signOut({ scope: 'local' })

function Message({ children, canSignOut }) {
  return (
    <main className="login">
      <div className="login-card">
        <p>{children}</p>
        {canSignOut && (
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        )}
      </div>
    </main>
  )
}

// Checks the signed-in account is the owner before showing the app.
// This is for a clear message only: the database does the protecting.
function OwnerCheck({ children }) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false
    supabase.rpc('am_i_owner').then(({ data, error }) => {
      if (!cancelled) setResult({ owner: data === true, error: error?.message })
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (!result) return <Message>Loading...</Message>
  if (result.error) {
    return (
      <Message canSignOut>
        Could not check your access: {result.error}. Check your connection, and
        that sql/app-login.sql has been run.
      </Message>
    )
  }
  if (!result.owner) {
    return <Message canSignOut>This account does not have access.</Message>
  }
  return children
}

// children is a function that gets signOut and your email
export default function AuthGate({ children }) {
  // undefined: still checking. null: signed out.
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    if (!supabase) return
    // Fires straight away with the saved sign-in, then on every change
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) {
    return (
      <Message>
        Missing Supabase settings. Check .env.local (or your hosting settings),
        then restart or redeploy.
      </Message>
    )
  }
  if (session === undefined) return <Message>Loading...</Message>
  if (!session) return <Login />

  // The key starts everything fresh if a different account signs in.
  // Signing out removes every screen, along with the data it loaded.
  return (
    <OwnerCheck key={session.user.id}>
      {children(signOut, session.user.email)}
    </OwnerCheck>
  )
}
