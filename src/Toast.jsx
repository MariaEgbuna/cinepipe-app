import { useEffect, useState } from 'react'

export default function Toast() {
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let timer
    function show(e) {
      setMessage(e.detail)
      clearTimeout(timer)
      // longer when there is something to tap
      timer = setTimeout(() => setMessage(null), e.detail.action ? 6000 : 4000)
    }
    window.addEventListener('toast', show)
    return () => {
      window.removeEventListener('toast', show)
      clearTimeout(timer)
    }
  }, [])

  if (!message) return null
  const { text, action } = message
  return (
    <p className="toast" role="status" onClick={() => setMessage(null)}>
      {text}
      {action && (
        <button type="button" className="toast-action" onClick={action.run}>
          {action.label}
        </button>
      )}
    </p>
  )
}
