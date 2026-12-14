import { useState } from 'react'
import { supabase } from './supabaseClient'
import Brand from './Brand'

export default function Login({ onBack }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function signIn(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    // On success the app switches screens by itself
    if (error) {
      setError(error.message)
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={signIn}>
        <h1 className="screen-title">
          <Brand />
        </h1>
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="note note-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
        <button type="button" onClick={onBack}>
          Back to the app
        </button>
      </form>
    </main>
  )
}
